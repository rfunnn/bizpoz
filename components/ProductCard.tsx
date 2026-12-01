import { TouchableOpacity, Text, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Product } from '@/lib/types';
import { colors, radius, spacing } from '@/lib/theme';

interface Props {
  product: Product;
  onPress: () => void;
}

export function ProductCard({ product, onPress }: Props) {
  const outOfStock = product.stock <= 0;

  return (
    <TouchableOpacity
      style={[styles.card, outOfStock && styles.cardDisabled]}
      onPress={onPress}
      disabled={outOfStock}
      activeOpacity={0.75}
    >
      <View style={styles.iconWrapper}>
        <Ionicons name="cube-outline" size={28} color={outOfStock ? colors.textLight : colors.primary} />
      </View>
      {product.category && (
        <View style={styles.badge}>
          <Text style={styles.badgeText} numberOfLines={1}>{product.category}</Text>
        </View>
      )}
      <Text style={[styles.name, outOfStock && styles.textDisabled]} numberOfLines={2}>{product.name}</Text>
      <Text style={[styles.price, outOfStock && styles.textDisabled]}>RM {product.price.toFixed(2)}</Text>
      <Text style={[styles.stock, outOfStock && styles.stockOut]}>
        {outOfStock ? 'Out of stock' : `Stock: ${product.stock}`}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    margin: 4,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.sm,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 120,
    justifyContent: 'center',
  },
  cardDisabled: { opacity: 0.5, backgroundColor: colors.bg },
  iconWrapper: {
    width: 48,
    height: 48,
    borderRadius: radius.full,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  badge: {
    backgroundColor: colors.primaryLight,
    borderRadius: radius.full,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginBottom: 2,
    maxWidth: '100%',
  },
  badgeText: { fontSize: 9, color: colors.primary, fontWeight: '600' },
  name: { fontSize: 12, fontWeight: '600', color: colors.text, textAlign: 'center', marginVertical: 2 },
  price: { fontSize: 13, fontWeight: '700', color: colors.primary },
  stock: { fontSize: 10, color: colors.textSecondary, marginTop: 2 },
  stockOut: { color: colors.danger },
  textDisabled: { color: colors.textLight },
});
