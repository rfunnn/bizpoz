import { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, Modal, ScrollView,
  ActivityIndicator, RefreshControl, TouchableOpacity, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/auth';
import { Order } from '@/lib/types';
import { OrderCard } from '@/components/OrderCard';
import { colors, spacing, radius } from '@/lib/theme';
import { format } from 'date-fns';

export default function OrdersScreen() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selected, setSelected] = useState<Order | null>(null);
  const { business } = useAuthStore();

  const load = useCallback(async () => {
    if (!business) return;
    const { data } = await supabase
      .from('orders')
      .select('*, order_items(*)')
      .eq('business_id', business.id)
      .order('created_at', { ascending: false })
      .limit(100);
    if (data) setOrders(data as Order[]);
    setLoading(false);
    setRefreshing(false);
  }, [business]);

  useEffect(() => { load(); }, [load]);

  const handleVoid = (order: Order) => {
    Alert.alert('Void Order', 'Mark this order as voided?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Void', style: 'destructive',
        onPress: async () => {
          await supabase.from('orders').update({ status: 'voided' }).eq('id', order.id);
          setSelected(null);
          load();
        },
      },
    ]);
  };

  if (loading) {
    return <View style={styles.loading}><ActivityIndicator size="large" color={colors.primary} /></View>;
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Orders</Text>
        <Text style={styles.headerSub}>{orders.length} total</Text>
      </View>

      <FlatList
        data={orders}
        keyExtractor={(i) => i.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
        renderItem={({ item }) => <OrderCard order={item} onPress={() => setSelected(item)} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="receipt-outline" size={56} color={colors.textLight} />
            <Text style={styles.emptyText}>No orders yet</Text>
            <Text style={styles.emptySubtext}>Start a sale from the POS tab</Text>
          </View>
        }
      />

      {/* Order Detail Modal */}
      <Modal visible={!!selected} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setSelected(null)}>
        {selected && (
          <SafeAreaView style={styles.modal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Order Details</Text>
              <TouchableOpacity onPress={() => setSelected(null)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={styles.detail}>
              <View style={styles.detailMeta}>
                <Text style={styles.orderId}>#{selected.id.slice(-8).toUpperCase()}</Text>
                <Text style={styles.orderDate}>{format(new Date(selected.created_at), 'dd MMM yyyy, h:mm a')}</Text>
              </View>

              <View style={styles.section}>
                <Text style={styles.sectionLabel}>Items</Text>
                {selected.order_items?.map((item) => (
                  <View key={item.id} style={styles.itemRow}>
                    <Text style={styles.itemName} numberOfLines={1}>{item.product_name}</Text>
                    <Text style={styles.itemQty}>×{item.quantity}</Text>
                    <Text style={styles.itemPrice}>RM {item.total_price.toFixed(2)}</Text>
                  </View>
                ))}
              </View>

              <View style={styles.section}>
                <Text style={styles.sectionLabel}>Payment</Text>
                <View style={styles.payRow}>
                  <Text style={styles.payLabel}>Method</Text>
                  <Text style={styles.payValue}>{selected.payment_method.toUpperCase()}</Text>
                </View>
                <View style={styles.payRow}>
                  <Text style={styles.payLabel}>Subtotal</Text>
                  <Text style={styles.payValue}>RM {selected.subtotal.toFixed(2)}</Text>
                </View>
                {selected.discount > 0 && (
                  <View style={styles.payRow}>
                    <Text style={styles.payLabel}>Discount</Text>
                    <Text style={[styles.payValue, { color: colors.success }]}>-RM {selected.discount.toFixed(2)}</Text>
                  </View>
                )}
                <View style={[styles.payRow, styles.totalRow]}>
                  <Text style={styles.totalLabel}>Total</Text>
                  <Text style={styles.totalValue}>RM {selected.total.toFixed(2)}</Text>
                </View>
                {selected.payment_method === 'cash' && (
                  <>
                    <View style={styles.payRow}>
                      <Text style={styles.payLabel}>Amount Paid</Text>
                      <Text style={styles.payValue}>RM {(selected.amount_paid ?? 0).toFixed(2)}</Text>
                    </View>
                    <View style={styles.payRow}>
                      <Text style={styles.payLabel}>Change</Text>
                      <Text style={[styles.payValue, { color: colors.success }]}>RM {selected.change_amount.toFixed(2)}</Text>
                    </View>
                  </>
                )}
              </View>

              {selected.status === 'completed' && (
                <TouchableOpacity style={styles.voidBtn} onPress={() => handleVoid(selected)}>
                  <Ionicons name="close-circle-outline" size={18} color={colors.danger} />
                  <Text style={styles.voidBtnText}>Void Order</Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          </SafeAreaView>
        )}
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.md, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  headerTitle: { fontSize: 20, fontWeight: '800', color: colors.text },
  headerSub: { fontSize: 13, color: colors.textSecondary },
  list: { padding: spacing.md },
  empty: { alignItems: 'center', paddingVertical: 80, gap: spacing.sm },
  emptyText: { fontSize: 16, fontWeight: '600', color: colors.textSecondary },
  emptySubtext: { fontSize: 13, color: colors.textLight },
  modal: { flex: 1, backgroundColor: colors.bg },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface },
  modalTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
  detail: { padding: spacing.md, gap: spacing.md },
  detailMeta: { backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, borderWidth: 1, borderColor: colors.border },
  orderId: { fontSize: 20, fontWeight: '800', color: colors.text },
  orderDate: { fontSize: 13, color: colors.textSecondary, marginTop: 4 },
  section: { backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, borderWidth: 1, borderColor: colors.border, gap: spacing.sm },
  sectionLabel: { fontSize: 12, fontWeight: '700', color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },
  itemRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  itemName: { flex: 1, fontSize: 14, color: colors.text },
  itemQty: { fontSize: 13, color: colors.textSecondary, marginHorizontal: spacing.sm },
  itemPrice: { fontSize: 14, fontWeight: '600', color: colors.text, minWidth: 80, textAlign: 'right' },
  payRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  totalRow: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm, marginTop: 4 },
  payLabel: { fontSize: 14, color: colors.textSecondary },
  payValue: { fontSize: 14, fontWeight: '600', color: colors.text },
  totalLabel: { fontSize: 16, fontWeight: '700', color: colors.text },
  totalValue: { fontSize: 18, fontWeight: '800', color: colors.primary },
  voidBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.danger },
  voidBtnText: { color: colors.danger, fontWeight: '600', fontSize: 15 },
});
