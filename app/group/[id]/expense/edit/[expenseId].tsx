import { db } from '@/config/firebase';
import { useAuth } from '@/context/AuthContext';
import { Expense, Group } from '@/types/group';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';

export default function EditExpenseScreen() {
  const { id, expenseId } = useLocalSearchParams();
  const [expense, setExpense] = useState<Expense | null>(null);
  const [group, setGroup] = useState<Group | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  
  const { user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    loadData();
  }, [expenseId]);

  const loadData = async () => {
    try {
      // Load expense
      const expenseDoc = await getDoc(doc(db, 'expenses', expenseId as string));
      if (expenseDoc.exists()) {
        const expenseData = { id: expenseDoc.id, ...expenseDoc.data() } as Expense;
        setExpense(expenseData);
        setDescription(expenseData.description);
        setAmount(expenseData.amount.toString());
        setSelectedMembers(expenseData.splitAmong);
      }

      // Load group
      const groupDoc = await getDoc(doc(db, 'groups', id as string));
      if (groupDoc.exists()) {
        setGroup({ id: groupDoc.id, ...groupDoc.data() } as Group);
      }
    } catch (error) {
      console.error('Error loading data:', error);
      Alert.alert('Lỗi', 'Không thể tải thông tin hóa đơn');
    } finally {
      setLoading(false);
    }
  };

  const toggleMemberSelection = (userId: string) => {
    if (selectedMembers.includes(userId)) {
      setSelectedMembers(selectedMembers.filter(id => id !== userId));
    } else {
      setSelectedMembers([...selectedMembers, userId]);
    }
  };

  const handleSave = async () => {
    if (!description.trim()) {
      Alert.alert('Lỗi', 'Vui lòng nhập mô tả chi tiêu');
      return;
    }

    const amountNum = parseFloat(amount);
    if (isNaN(amountNum) || amountNum <= 0) {
      Alert.alert('Lỗi', 'Vui lòng nhập số tiền hợp lệ');
      return;
    }

    if (selectedMembers.length === 0) {
      Alert.alert('Lỗi', 'Vui lòng chọn ít nhất một người chia tiền');
      return;
    }

    setSaving(true);
    try {
      await updateDoc(doc(db, 'expenses', expenseId as string), {
        description: description.trim(),
        amount: amountNum,
        splitAmong: selectedMembers,
      });

      Alert.alert('Thành công', 'Đã cập nhật hóa đơn');
      router.back();
    } catch (error) {
      console.error('Error updating expense:', error);
      Alert.alert('Lỗi', 'Không thể cập nhật hóa đơn');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator size="large" color="#fff" />
      </View>
    );
  }

  if (!expense || !group) {
    return null;
  }

  return (
    <ScrollView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backText}>← Hủy</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Chỉnh sửa hóa đơn</Text>
      </View>

      <View style={styles.content}>
        {/* Description */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>Mô tả chi tiêu</Text>
          <TextInput
            style={styles.input}
            placeholder="Ví dụ: Ăn tối, Xem phim..."
            placeholderTextColor="#666"
            value={description}
            onChangeText={setDescription}
            editable={!saving}
          />
        </View>

        {/* Amount */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>Số tiền (₫)</Text>
          <TextInput
            style={styles.input}
            placeholder="0"
            placeholderTextColor="#666"
            keyboardType="numeric"
            value={amount}
            onChangeText={setAmount}
            editable={!saving}
          />
        </View>

        {/* Members Selection */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>Chia cho ({selectedMembers.length} người)</Text>
          <View style={styles.membersContainer}>
            {group.members.map((member, index) => (
              <TouchableOpacity
                key={index}
                style={[
                  styles.memberChip,
                  selectedMembers.includes(member.userId) && styles.memberChipSelected,
                ]}
                onPress={() => toggleMemberSelection(member.userId)}
                disabled={saving}
              >
                <Text
                  style={[
                    styles.memberChipText,
                    selectedMembers.includes(member.userId) && styles.memberChipTextSelected,
                  ]}
                >
                  {member.displayName}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Share Amount Preview */}
        {selectedMembers.length > 0 && amount && !isNaN(parseFloat(amount)) && (
          <View style={styles.previewCard}>
            <Text style={styles.previewLabel}>Mỗi người trả:</Text>
            <Text style={styles.previewAmount}>
              {(parseFloat(amount) / selectedMembers.length).toLocaleString()} ₫
            </Text>
          </View>
        )}

        {/* Save Button */}
        <TouchableOpacity
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#000" />
          ) : (
            <Text style={styles.saveButtonText}>Lưu thay đổi</Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    padding: 20,
    paddingTop: 60,
    backgroundColor: '#1a1a1a',
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  backButton: {
    marginBottom: 16,
  },
  backText: {
    color: '#fff',
    fontSize: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  content: {
    padding: 20,
  },
  formGroup: {
    marginBottom: 24,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 8,
    padding: 16,
    fontSize: 16,
    color: '#fff',
  },
  membersContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  memberChip: {
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  memberChipSelected: {
    backgroundColor: '#4ade80',
    borderColor: '#4ade80',
  },
  memberChipText: {
    fontSize: 14,
    color: '#999',
    fontWeight: '600',
  },
  memberChipTextSelected: {
    color: '#000',
  },
  previewCard: {
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    marginBottom: 24,
  },
  previewLabel: {
    fontSize: 14,
    color: '#999',
    marginBottom: 8,
  },
  previewAmount: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#4ade80',
  },
  saveButton: {
    backgroundColor: '#4ade80',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: '600',
  },
});
