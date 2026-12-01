import { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, RefreshControl, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/auth';
import { colors, spacing, radius } from '@/lib/theme';
import { startOfDay, startOfWeek, startOfMonth, format } from 'date-fns';

interface Stats {
  todayRevenue: number;
  todayOrders: number;
  weekRevenue: number;
  weekOrders: number;
  monthRevenue: number;
  monthOrders: number;
}

interface TopProduct {
  product_name: string;
  total_qty: number;
  total_revenue: number;
}

export default function ReportsScreen() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [topProducts, setTopProducts] = useState<TopProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { business } = useAuthStore();

  const load = useCallback(async () => {
    if (!business) return;

    const now = new Date();
    const todayStart = startOfDay(now).toISOString();
    const weekStart = startOfWeek(now).toISOString();
    const monthStart = startOfMonth(now).toISOString();

    const [todayRes, weekRes, monthRes, itemsRes] = await Promise.all([
      supabase.from('orders').select('total').eq('business_id', business.id).eq('status', 'completed').gte('created_at', todayStart),
      supabase.from('orders').select('total').eq('business_id', business.id).eq('status', 'completed').gte('created_at', weekStart),
      supabase.from('orders').select('total').eq('business_id', business.id).eq('status', 'completed').gte('created_at', monthStart),
      supabase.from('order_items').select('product_name, quantity, total_price, orders!inner(business_id, status, created_at)').eq('orders.business_id', business.id).eq('orders.status', 'completed').gte('orders.created_at', monthStart),
    ]);

    const sum = (rows: { total: number }[]) => rows.reduce((s, r) => s + r.total, 0);

    setStats({
      todayRevenue: sum(todayRes.data ?? []),
      todayOrders: todayRes.data?.length ?? 0,
      weekRevenue: sum(weekRes.data ?? []),
      weekOrders: weekRes.data?.length ?? 0,
      monthRevenue: sum(monthRes.data ?? []),
      monthOrders: monthRes.data?.length ?? 0,
    });

    // Aggregate top products
    const map = new Map<string, TopProduct>();
    for (const item of itemsRes.data ?? []) {
      const existing = map.get(item.product_name) ?? { product_name: item.product_name, total_qty: 0, total_revenue: 0 };
      map.set(item.product_name, {
        ...existing,
        total_qty: existing.total_qty + item.quantity,
        total_revenue: existing.total_revenue + item.total_price,
      });
    }
    setTopProducts(Array.from(map.values()).sort((a, b) => b.total_qty - a.total_qty).slice(0, 10));

    setLoading(false);
    setRefreshing(false);
  }, [business]);

  useEffect(() => { load(); }, [load]);

  if (loading) {
    return <View style={styles.loading}><ActivityIndicator size="large" color={colors.primary} /></View>;
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Reports</Text>
        <Text style={styles.headerSub}>{format(new Date(), 'MMMM yyyy')}</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
      >
        {/* Stat Cards */}
        <View style={styles.cardRow}>
          <StatCard label="Today" revenue={stats?.todayRevenue ?? 0} orders={stats?.todayOrders ?? 0} color={colors.primary} />
          <StatCard label="This Week" revenue={stats?.weekRevenue ?? 0} orders={stats?.weekOrders ?? 0} color={colors.success} />
        </View>
        <View style={styles.monthCard}>
          <View>
            <Text style={styles.monthLabel}>This Month</Text>
            <Text style={styles.monthRevenue}>RM {(stats?.monthRevenue ?? 0).toFixed(2)}</Text>
          </View>
          <View style={styles.monthRight}>
            <Text style={styles.monthOrders}>{stats?.monthOrders ?? 0}</Text>
            <Text style={styles.monthOrdersLabel}>orders</Text>
          </View>
        </View>

        {/* Top Products */}
        <Text style={styles.sectionTitle}>Top Products This Month</Text>
        {topProducts.length === 0 ? (
          <View style={styles.emptySection}>
            <Ionicons name="bar-chart-outline" size={40} color={colors.textLight} />
            <Text style={styles.emptyText}>No sales data yet</Text>
          </View>
        ) : (
          topProducts.map((p, i) => (
            <View key={p.product_name} style={styles.topRow}>
              <View style={styles.topRank}>
                <Text style={styles.topRankText}>{i + 1}</Text>
              </View>
              <View style={styles.topInfo}>
                <Text style={styles.topName} numberOfLines={1}>{p.product_name}</Text>
                <Text style={styles.topQty}>{p.total_qty} sold</Text>
              </View>
              <Text style={styles.topRevenue}>RM {p.total_revenue.toFixed(2)}</Text>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function StatCard({ label, revenue, orders, color }: { label: string; revenue: number; orders: number; color: string }) {
  return (
    <View style={[statStyles.card, { borderTopColor: color }]}>
      <Text style={statStyles.label}>{label}</Text>
      <Text style={[statStyles.revenue, { color }]}>RM {revenue.toFixed(2)}</Text>
      <Text style={statStyles.orders}>{orders} order{orders !== 1 ? 's' : ''}</Text>
    </View>
  );
}

const statStyles = StyleSheet.create({
  card: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, borderWidth: 1, borderColor: colors.border, borderTopWidth: 3 },
  label: { fontSize: 12, fontWeight: '700', color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5 },
  revenue: { fontSize: 20, fontWeight: '800', marginTop: 4 },
  orders: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.md, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  headerTitle: { fontSize: 20, fontWeight: '800', color: colors.text },
  headerSub: { fontSize: 13, color: colors.textSecondary },
  content: { padding: spacing.md, gap: spacing.md },
  cardRow: { flexDirection: 'row', gap: spacing.sm },
  monthCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.primary, borderRadius: radius.md, padding: spacing.lg },
  monthLabel: { fontSize: 13, fontWeight: '700', color: 'rgba(255,255,255,0.8)', textTransform: 'uppercase', letterSpacing: 0.5 },
  monthRevenue: { fontSize: 28, fontWeight: '800', color: '#fff', marginTop: 4 },
  monthRight: { alignItems: 'center' },
  monthOrders: { fontSize: 32, fontWeight: '800', color: '#fff' },
  monthOrdersLabel: { fontSize: 13, color: 'rgba(255,255,255,0.8)', fontWeight: '600' },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginTop: spacing.sm },
  emptySection: { alignItems: 'center', paddingVertical: spacing.xl, gap: spacing.sm },
  emptyText: { fontSize: 14, color: colors.textSecondary },
  topRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, borderWidth: 1, borderColor: colors.border, gap: spacing.sm },
  topRank: { width: 28, height: 28, borderRadius: radius.full, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  topRankText: { fontSize: 13, fontWeight: '800', color: colors.primary },
  topInfo: { flex: 1 },
  topName: { fontSize: 14, fontWeight: '600', color: colors.text },
  topQty: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  topRevenue: { fontSize: 14, fontWeight: '700', color: colors.primary },
});
