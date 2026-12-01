import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Order } from '@/lib/types';
import { colors, radius, spacing } from '@/lib/theme';
import { format } from 'date-fns';

interface Props {
  order: Order;
  onPress?: () => void;
}

const methodIcon: Record<string, keyof typeof Ionicons.glyphMap> = {
  cash: 'cash-outline',
  card: 'card-outline',
  qr: 'qr-code-outline',
  other: 'ellipsis-horizontal-outline',
};

export function OrderCard({ order, onPress }: Props) {
  const itemCount = order.order_items?.reduce((s, i) => s + i.quantity, 0) ?? 0;

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.8}>
      <View style={styles.left}>
        <View style={styles.iconBox}>
          <Ionicons name={methodIcon[order.payment_method]} size={20} color={colors.primary} />
        </View>
        <View>
          <Text style={styles.id}>#{order.id.slice(-6).toUpperCase()}</Text>
          <Text style={styles.meta}>
            {format(new Date(order.created_at), 'dd MMM, h:mm a')} · {itemCount} item{itemCount !== 1 ? 's' : ''}
          </Text>
        </View>
      </View>
      <View style={styles.right}>
        <Text style={styles.total}>RM {order.total.toFixed(2)}</Text>
        <View style={[styles.badge, order.status === 'voided' && styles.badgeVoid]}>
          <Text style={[styles.badgeText, order.status === 'voided' && styles.badgeVoidText]}>
            {order.status}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  left: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1 },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  id: { fontSize: 14, fontWeight: '700', color: colors.text },
  meta: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  right: { alignItems: 'flex-end', gap: spacing.xs },
  total: { fontSize: 15, fontWeight: '700', color: colors.primary },
  badge: {
    backgroundColor: colors.successLight,
    borderRadius: radius.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeVoid: { backgroundColor: colors.dangerLight },
  badgeText: { fontSize: 11, fontWeight: '600', color: colors.success },
  badgeVoidText: { color: colors.danger },
});
