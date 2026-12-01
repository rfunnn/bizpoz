import { useState } from 'react';
import { View, Text, StyleSheet, Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/auth';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { colors, spacing, radius } from '@/lib/theme';

export default function OnboardingScreen() {
  const [businessName, setBusinessName] = useState('');
  const [loading, setLoading] = useState(false);
  const { user, setBusiness } = useAuthStore();
  const router = useRouter();

  const handleCreate = async () => {
    if (!businessName.trim()) {
      Alert.alert('Required', 'Please enter your business name.');
      return;
    }
    if (!user) return;

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('businesses')
        .insert({ name: businessName.trim(), owner_id: user.id })
        .select()
        .single();

      if (error) throw error;
      setBusiness(data);
      router.replace('/(app)');
    } catch {
      Alert.alert('Error', 'Failed to create business. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.iconWrapper}>
            <Ionicons name="storefront-outline" size={48} color={colors.primary} />
          </View>
          <Text style={styles.title}>Set up your business</Text>
          <Text style={styles.subtitle}>Enter your business name to get started.</Text>

          <Input
            label="Business Name"
            placeholder="e.g. Kedai Kopi Azman"
            value={businessName}
            onChangeText={setBusinessName}
            autoCapitalize="words"
            autoFocus
          />

          <Button title="Create Business" onPress={handleCreate} loading={loading} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { flexGrow: 1, padding: spacing.lg, justifyContent: 'center' },
  iconWrapper: {
    width: 88,
    height: 88,
    borderRadius: radius.full,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: spacing.lg,
  },
  title: { fontSize: 26, fontWeight: '800', color: colors.text, textAlign: 'center', marginBottom: spacing.sm },
  subtitle: { fontSize: 15, color: colors.textSecondary, textAlign: 'center', marginBottom: spacing.xl },
});
