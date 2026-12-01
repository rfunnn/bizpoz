import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput,
  Modal, ScrollView, Alert, ActivityIndicator, RefreshControl,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/auth';
import { useCartStore } from '@/store/cart';
import { ProductCard } from '@/components/ProductCard';
import { CartItem } from '@/components/CartItem';
import { Product } from '@/lib/types';
import { colors, spacing, radius } from '@/lib/theme';

type PaymentMethod = 'cash' | 'card' | 'qr';

export default function POSScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>(['All']);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showCart, setShowCart] = useState(false);
  const [showCheckout, setShowCheckout] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [amountPaid, setAmountPaid] = useState('');
  const [processing, setProcessing] = useState(false);

  const { business } = useAuthStore();
  const { items, addItem, getTotal, getItemCount, clearCart } = useCartStore();

  const loadProducts = useCallback(async () => {
    if (!business) return;
    const { data } = await supabase
      .from('products')
      .select('*')
      .eq('business_id', business.id)
      .eq('is_active', true)
      .order('name');

    if (data) {
      setProducts(data);
      const cats = ['All', ...Array.from(new Set(data.map((p) => p.category ?? 'Uncategorized')))];
      setCategories(cats);
    }
    setLoading(false);
    setRefreshing(false);
  }, [business]);

  useEffect(() => { loadProducts(); }, [loadProducts]);

  const filtered = useMemo(() =>
    products.filter((p) => {
      const catMatch = selectedCategory === 'All' || (p.category ?? 'Uncategorized') === selectedCategory;
      const searchMatch = p.name.toLowerCase().includes(searchQuery.toLowerCase());
      return catMatch && searchMatch;
    }), [products, selectedCategory, searchQuery]);

  const total = getTotal();
  const itemCount = getItemCount();
  const change = Math.max(0, (parseFloat(amountPaid) || 0) - total);

  const handleCheckout = async () => {
    if (!business || items.length === 0) return;
    if (paymentMethod === 'cash' && (parseFloat(amountPaid) || 0) < total) {
      Alert.alert('Insufficient Amount', 'Amount paid is less than the total.');
      return;
    }

    setProcessing(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();

      const { data: order, error: orderErr } = await supabase
        .from('orders')
        .insert({
          business_id: business.id,
          cashier_id: user!.id,
          subtotal: total,
          discount: 0,
          total,
          payment_method: paymentMethod,
          amount_paid: paymentMethod === 'cash' ? parseFloat(amountPaid) : total,
          change_amount: paymentMethod === 'cash' ? change : 0,
          status: 'completed',
        })
        .select()
        .single();

      if (orderErr) throw orderErr;

      await supabase.from('order_items').insert(
        items.map((i) => ({
          order_id: order.id,
          product_id: i.product.id,
          product_name: i.product.name,
          quantity: i.quantity,
          unit_price: i.product.price,
          total_price: i.product.price * i.quantity,
        }))
      );

      for (const i of items) {
        await supabase
          .from('products')
          .update({ stock: Math.max(0, i.product.stock - i.quantity) })
          .eq('id', i.product.id);
      }

      clearCart();
      setShowCheckout(false);
      setAmountPaid('');
      setPaymentMethod('cash');
      loadProducts();
      Alert.alert('Payment Received!', paymentMethod === 'cash' ? `Change: RM ${change.toFixed(2)}` : 'Transaction complete.');
    } catch {
      Alert.alert('Error', 'Failed to process order. Please try again.');
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>POS</Text>
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={16} color={colors.textSecondary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search products..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholderTextColor={colors.textLight}
          />
        </View>
        <TouchableOpacity style={styles.cartBtn} onPress={() => setShowCart(true)}>
          <Ionicons name="cart-outline" size={24} color={colors.text} />
          {itemCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{itemCount > 99 ? '99+' : itemCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Categories */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catsRow} contentContainerStyle={styles.catsContent}>
        {categories.map((cat) => (
          <TouchableOpacity
            key={cat}
            style={[styles.catChip, selectedCategory === cat && styles.catChipActive]}
            onPress={() => setSelectedCategory(cat)}
          >
            <Text style={[styles.catText, selectedCategory === cat && styles.catTextActive]}>{cat}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Products */}
      <FlatList
        data={filtered}
        numColumns={3}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <ProductCard product={item} onPress={() => addItem(item)} />}
        contentContainerStyle={styles.grid}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadProducts(); }} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="cube-outline" size={48} color={colors.textLight} />
            <Text style={styles.emptyText}>No products found</Text>
            <Text style={styles.emptySubtext}>Add products in the Products tab</Text>
          </View>
        }
      />

      {/* Cart bar */}
      {itemCount > 0 && (
        <View style={styles.cartBar}>
          <View>
            <Text style={styles.cartBarItems}>{itemCount} item{itemCount !== 1 ? 's' : ''}</Text>
            <Text style={styles.cartBarTotal}>RM {total.toFixed(2)}</Text>
          </View>
          <TouchableOpacity style={styles.checkoutBtn} onPress={() => setShowCheckout(true)}>
            <Text style={styles.checkoutBtnText}>Checkout</Text>
            <Ionicons name="arrow-forward" size={18} color="#fff" />
          </TouchableOpacity>
        </View>
      )}

      {/* Cart Modal */}
      <Modal visible={showCart} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Cart</Text>
            <TouchableOpacity onPress={() => setShowCart(false)}>
              <Ionicons name="close" size={24} color={colors.text} />
            </TouchableOpacity>
          </View>
          {items.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="cart-outline" size={48} color={colors.textLight} />
              <Text style={styles.emptyText}>Cart is empty</Text>
            </View>
          ) : (
            <>
              <ScrollView style={styles.cartList} contentContainerStyle={{ padding: spacing.md }}>
                {items.map((item) => <CartItem key={item.product.id} item={item} />)}
              </ScrollView>
              <View style={styles.cartFooter}>
                <View style={styles.totalRow}>
                  <Text style={styles.totalLabel}>Total</Text>
                  <Text style={styles.totalValue}>RM {total.toFixed(2)}</Text>
                </View>
                <TouchableOpacity
                  style={styles.checkoutBtn}
                  onPress={() => { setShowCart(false); setShowCheckout(true); }}
                >
                  <Text style={styles.checkoutBtnText}>Proceed to Checkout</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </SafeAreaView>
      </Modal>

      {/* Checkout Modal */}
      <Modal visible={showCheckout} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modal}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Checkout</Text>
              <TouchableOpacity onPress={() => setShowCheckout(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.cartList} contentContainerStyle={{ padding: spacing.md }}>
              <Text style={styles.sectionLabel}>Order Summary</Text>
              {items.map((i) => (
                <View key={i.product.id} style={styles.summaryRow}>
                  <Text style={styles.summaryName}>{i.product.name} ×{i.quantity}</Text>
                  <Text style={styles.summaryPrice}>RM {(i.product.price * i.quantity).toFixed(2)}</Text>
                </View>
              ))}
              <View style={styles.divider} />
              <View style={styles.summaryRow}>
                <Text style={styles.totalLabel}>Total</Text>
                <Text style={styles.totalValue}>RM {total.toFixed(2)}</Text>
              </View>

              <Text style={[styles.sectionLabel, { marginTop: spacing.lg }]}>Payment Method</Text>
              <View style={styles.paymentRow}>
                {(['cash', 'card', 'qr'] as PaymentMethod[]).map((m) => (
                  <TouchableOpacity
                    key={m}
                    style={[styles.paymentBtn, paymentMethod === m && styles.paymentBtnActive]}
                    onPress={() => setPaymentMethod(m)}
                  >
                    <Ionicons
                      name={m === 'cash' ? 'cash-outline' : m === 'card' ? 'card-outline' : 'qr-code-outline'}
                      size={22}
                      color={paymentMethod === m ? '#fff' : colors.text}
                    />
                    <Text style={[styles.paymentBtnText, paymentMethod === m && styles.paymentBtnTextActive]}>
                      {m.charAt(0).toUpperCase() + m.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {paymentMethod === 'cash' && (
                <View style={styles.cashSection}>
                  <Text style={styles.sectionLabel}>Amount Paid (RM)</Text>
                  <TextInput
                    style={styles.amountInput}
                    placeholder="0.00"
                    value={amountPaid}
                    onChangeText={setAmountPaid}
                    keyboardType="decimal-pad"
                    placeholderTextColor={colors.textLight}
                  />
                  <View style={styles.changeRow}>
                    <Text style={styles.changeLabel}>Change</Text>
                    <Text style={styles.changeValue}>RM {change.toFixed(2)}</Text>
                  </View>
                </View>
              )}
            </ScrollView>
            <View style={styles.cartFooter}>
              <TouchableOpacity
                style={[styles.checkoutBtn, processing && { opacity: 0.6 }]}
                onPress={handleCheckout}
                disabled={processing}
              >
                {processing
                  ? <ActivityIndicator color="#fff" />
                  : <Text style={styles.checkoutBtnText}>Confirm Payment · RM {total.toFixed(2)}</Text>
                }
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.sm, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border, gap: spacing.sm },
  headerTitle: { fontSize: 20, fontWeight: '800', color: colors.text },
  searchBar: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.bg, borderRadius: radius.full, paddingHorizontal: spacing.sm, height: 38, gap: 6 },
  searchInput: { flex: 1, fontSize: 14, color: colors.text },
  cartBtn: { position: 'relative', padding: 4 },
  badge: { position: 'absolute', top: 0, right: 0, backgroundColor: colors.danger, borderRadius: radius.full, minWidth: 16, height: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  badgeText: { color: '#fff', fontSize: 9, fontWeight: '700' },
  catsRow: { backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border, maxHeight: 48 },
  catsContent: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, gap: spacing.sm },
  catChip: { paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: radius.full, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border },
  catChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  catText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  catTextActive: { color: '#fff' },
  grid: { padding: 4, paddingBottom: 100 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 80, gap: spacing.sm },
  emptyText: { fontSize: 16, fontWeight: '600', color: colors.textSecondary },
  emptySubtext: { fontSize: 13, color: colors.textLight },
  cartBar: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.surface, padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, shadowColor: '#000', shadowOffset: { width: 0, height: -2 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 8 },
  cartBarItems: { fontSize: 12, color: colors.textSecondary },
  cartBarTotal: { fontSize: 18, fontWeight: '800', color: colors.text },
  checkoutBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: 12, paddingHorizontal: spacing.lg, gap: spacing.sm },
  checkoutBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  modal: { flex: 1, backgroundColor: colors.bg },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface },
  modalTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
  cartList: { flex: 1 },
  cartFooter: { padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
  totalLabel: { fontSize: 16, fontWeight: '600', color: colors.text },
  totalValue: { fontSize: 20, fontWeight: '800', color: colors.primary },
  sectionLabel: { fontSize: 13, fontWeight: '700', color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: spacing.sm },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  summaryName: { fontSize: 14, color: colors.text, flex: 1 },
  summaryPrice: { fontSize: 14, fontWeight: '600', color: colors.text },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.sm },
  paymentRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  paymentBtn: { flex: 1, alignItems: 'center', paddingVertical: spacing.md, borderRadius: radius.md, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border, gap: 4 },
  paymentBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  paymentBtnText: { fontSize: 13, fontWeight: '600', color: colors.text },
  paymentBtnTextActive: { color: '#fff' },
  cashSection: { marginTop: spacing.sm },
  amountInput: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.md, fontSize: 20, fontWeight: '700', color: colors.text, backgroundColor: colors.surface, marginBottom: spacing.sm },
  changeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.successLight, padding: spacing.md, borderRadius: radius.md },
  changeLabel: { fontSize: 15, fontWeight: '600', color: colors.success },
  changeValue: { fontSize: 20, fontWeight: '800', color: colors.success },
});
