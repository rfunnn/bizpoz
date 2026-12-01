import { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, Modal, Alert,
  ActivityIndicator, RefreshControl, KeyboardAvoidingView, Platform, ScrollView, Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/auth';
import { Product } from '@/lib/types';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { colors, spacing, radius } from '@/lib/theme';

interface ProductForm {
  name: string;
  price: string;
  stock: string;
  category: string;
}

const emptyForm: ProductForm = { name: '', price: '', stock: '0', category: '' };

export default function ProductsScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const { business } = useAuthStore();

  const load = useCallback(async () => {
    if (!business) return;
    const { data } = await supabase
      .from('products')
      .select('*')
      .eq('business_id', business.id)
      .order('name');
    if (data) setProducts(data);
    setLoading(false);
    setRefreshing(false);
  }, [business]);

  useEffect(() => { load(); }, [load]);

  const openAdd = () => { setEditing(null); setForm(emptyForm); setShowModal(true); };
  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({ name: p.name, price: p.price.toString(), stock: p.stock.toString(), category: p.category ?? '' });
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) { Alert.alert('Required', 'Product name is required.'); return; }
    const price = parseFloat(form.price);
    const stock = parseInt(form.stock, 10);
    if (isNaN(price) || price < 0) { Alert.alert('Invalid', 'Enter a valid price.'); return; }
    if (isNaN(stock) || stock < 0) { Alert.alert('Invalid', 'Enter a valid stock quantity.'); return; }
    if (!business) return;

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        price,
        stock,
        category: form.category.trim() || null,
        business_id: business.id,
      };

      if (editing) {
        const { error } = await supabase.from('products').update(payload).eq('id', editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('products').insert(payload);
        if (error) throw error;
      }
      setShowModal(false);
      load();
    } catch {
      Alert.alert('Error', 'Failed to save product.');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (p: Product) => {
    await supabase.from('products').update({ is_active: !p.is_active }).eq('id', p.id);
    load();
  };

  const handleDelete = (p: Product) => {
    Alert.alert('Delete Product', `Delete "${p.name}"? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          await supabase.from('products').delete().eq('id', p.id);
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
        <Text style={styles.headerTitle}>Products</Text>
        <TouchableOpacity style={styles.addBtn} onPress={openAdd}>
          <Ionicons name="add" size={22} color="#fff" />
          <Text style={styles.addBtnText}>Add</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={products}
        keyExtractor={(i) => i.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
        renderItem={({ item }) => (
          <View style={[styles.card, !item.is_active && styles.cardInactive]}>
            <View style={styles.cardLeft}>
              <View style={styles.cardIcon}>
                <Ionicons name="cube-outline" size={20} color={item.is_active ? colors.primary : colors.textLight} />
              </View>
              <View style={styles.cardInfo}>
                <Text style={[styles.cardName, !item.is_active && styles.textMuted]}>{item.name}</Text>
                <Text style={styles.cardMeta}>
                  {item.category ? `${item.category} · ` : ''}Stock: {item.stock}
                </Text>
              </View>
            </View>
            <View style={styles.cardRight}>
              <Text style={[styles.cardPrice, !item.is_active && styles.textMuted]}>RM {item.price.toFixed(2)}</Text>
              <View style={styles.cardActions}>
                <Switch
                  value={item.is_active}
                  onValueChange={() => toggleActive(item)}
                  trackColor={{ true: colors.primary }}
                  thumbColor="#fff"
                  style={{ transform: [{ scale: 0.8 }] }}
                />
                <TouchableOpacity onPress={() => openEdit(item)} style={styles.iconBtn}>
                  <Ionicons name="pencil-outline" size={18} color={colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handleDelete(item)} style={styles.iconBtn}>
                  <Ionicons name="trash-outline" size={18} color={colors.danger} />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="cube-outline" size={56} color={colors.textLight} />
            <Text style={styles.emptyText}>No products yet</Text>
            <TouchableOpacity style={styles.emptyBtn} onPress={openAdd}>
              <Text style={styles.emptyBtnText}>Add your first product</Text>
            </TouchableOpacity>
          </View>
        }
      />

      {/* Add/Edit Modal */}
      <Modal visible={showModal} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modal}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editing ? 'Edit Product' : 'Add Product'}</Text>
              <TouchableOpacity onPress={() => setShowModal(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
              <Input label="Product Name *" placeholder="e.g. Nasi Lemak" value={form.name} onChangeText={(v) => setForm((f) => ({ ...f, name: v }))} autoCapitalize="words" />
              <Input label="Price (RM) *" placeholder="0.00" value={form.price} onChangeText={(v) => setForm((f) => ({ ...f, price: v }))} keyboardType="decimal-pad" />
              <Input label="Stock Quantity" placeholder="0" value={form.stock} onChangeText={(v) => setForm((f) => ({ ...f, stock: v }))} keyboardType="number-pad" />
              <Input label="Category (optional)" placeholder="e.g. Food, Drinks, Electronics" value={form.category} onChangeText={(v) => setForm((f) => ({ ...f, category: v }))} autoCapitalize="words" />
              <Button title={editing ? 'Save Changes' : 'Add Product'} onPress={handleSave} loading={saving} style={{ marginTop: spacing.sm }} />
              <Button title="Cancel" onPress={() => setShowModal(false)} variant="ghost" />
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.md, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  headerTitle: { fontSize: 20, fontWeight: '800', color: colors.text },
  addBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: 8, paddingHorizontal: 14, gap: 4 },
  addBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  list: { padding: spacing.md, gap: spacing.sm },
  card: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, borderWidth: 1, borderColor: colors.border },
  cardInactive: { opacity: 0.6 },
  cardLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: spacing.sm },
  cardIcon: { width: 40, height: 40, borderRadius: radius.full, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  cardInfo: { flex: 1 },
  cardName: { fontSize: 14, fontWeight: '600', color: colors.text },
  cardMeta: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  cardRight: { alignItems: 'flex-end', gap: 4 },
  cardPrice: { fontSize: 15, fontWeight: '700', color: colors.primary },
  cardActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  iconBtn: { padding: 4 },
  textMuted: { color: colors.textLight },
  empty: { alignItems: 'center', paddingVertical: 80, gap: spacing.sm },
  emptyText: { fontSize: 16, fontWeight: '600', color: colors.textSecondary },
  emptyBtn: { backgroundColor: colors.primaryLight, borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.lg, marginTop: spacing.sm },
  emptyBtnText: { color: colors.primary, fontWeight: '700' },
  modal: { flex: 1, backgroundColor: colors.bg },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface },
  modalTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
  form: { padding: spacing.lg },
});
