import { db } from '@/config/firebase';
import { useAuth } from '@/context/AuthContext';
import { Group } from '@/types/group';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { addDoc, collection, doc, getDoc, increment, serverTimestamp, updateDoc } from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';

export default function AddExpenseScreen() {
  const { id } = useLocalSearchParams();
  const [group, setGroup] = useState<Group | null>(null);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    loadGroup();
  }, [id]);

  const loadGroup = async () => {
    try {
      const groupDoc = await getDoc(doc(db, 'groups', id as string));
      if (groupDoc.exists()) {
        const groupData = { id: groupDoc.id, ...groupDoc.data() } as Group;
        setGroup(groupData);
        // By default, split among all members
        setSelectedMembers(groupData.members.map(m => m.userId));
      }
    } catch (error) {
      console.error('Error loading group:', error);
      Alert.alert('Lỗi', 'Không thể tải thông tin nhóm');
      router.back();
    } finally {
      setLoading(false);
    }
  };

  const toggleMember = (userId: string) => {
    if (selectedMembers.includes(userId)) {
      // Don't allow deselecting if only one member selected
      if (selectedMembers.length === 1) {
        Alert.alert('Lỗi', 'Phải có ít nhất 1 người chia chi tiêu');
        return;
      }
      setSelectedMembers(selectedMembers.filter(id => id !== userId));
    } else {
      setSelectedMembers([...selectedMembers, userId]);
    }
  };

  const handleAddExpense = async () => {
    if (!description.trim()) {
      Alert.alert('Lỗi', 'Vui lòng nhập mô tả chi tiêu');
      return;
    }

    const amountNum = parseFloat(amount);
    if (!amount || isNaN(amountNum) || amountNum <= 0) {
      Alert.alert('Lỗi', 'Vui lòng nhập số tiền hợp lệ');
      return;
    }

    if (selectedMembers.length === 0) {
      Alert.alert('Lỗi', 'Vui lòng chọn ít nhất 1 người chia chi tiêu');
      return;
    }

    if (!user || !group) return;

    setSaving(true);
    try {
      const expenseData = {
        groupId: id as string,
        amount: amountNum,
        description: description.trim(),
        category: 'general',
        paidBy: user.uid,
        paidByName: user.displayName || 'User',
        splitAmong: selectedMembers,
        date: Date.now(),
        createdAt: serverTimestamp(),
        settled: false,
      };

      await addDoc(collection(db, 'expenses'), expenseData);

      // Update group total expense
      await updateDoc(doc(db, 'groups', id as string), {
        totalExpense: increment(amountNum),
      });

      Alert.alert('Thành công', 'Đã thêm chi tiêu!', [
        {
          text: 'OK',
          onPress: () => router.back(),
        },
      ]);
    } catch (error) {
      console.error('Error adding expense:', error);
      Alert.alert('Lỗi', 'Không thể thêm chi tiêu. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#fff" />
      </View>
    );
  }

  if (!group) return null;

  const amountPerPerson = amount && !isNaN(parseFloat(amount)) && selectedMembers.length > 0
    ? parseFloat(amount) / selectedMembers.length
    : 0;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScrollView>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Text style={styles.backText}>← Quay lại</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Thêm Chi Tiêu</Text>
          <Text style={styles.subtitle}>{group.name}</Text>
        </View>

        <View style={styles.form}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Mô tả chi tiêu *</Text>
            <TextInput
              style={styles.input}
              placeholder="Ví dụ: Ăn trưa, Đi chơi..."
              placeholderTextColor="#666"
              value={description}
              onChangeText={setDescription}
              editable={!saving}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Số tiền (₫) *</Text>
            <TextInput
              style={styles.input}
              placeholder="0"
              placeholderTextColor="#666"
              value={amount}
              onChangeText={setAmount}
              keyboardType="numeric"
              editable={!saving}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Người chi trả</Text>
            <View style={styles.paidByCard}>
              <Text style={styles.paidByText}>{user?.displayName || 'Bạn'}</Text>
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Chia cho ({selectedMembers.length} người)</Text>
            <View style={styles.membersGrid}>
              {group.members.map((member) => {
                const isSelected = selectedMembers.includes(member.userId);
                return (
                  <TouchableOpacity
                    key={member.userId}
                    style={[styles.memberChip, isSelected && styles.memberChipSelected]}
                    onPress={() => toggleMember(member.userId)}
                    disabled={saving}
                  >
                    <Text style={[styles.memberChipText, isSelected && styles.memberChipTextSelected]}>
                      {member.displayName}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {amountPerPerson > 0 && (
            <View style={styles.infoBox}>
              <Text style={styles.infoLabel}>Mỗi người phải trả:</Text>
              <Text style={styles.infoAmount}>
                {amountPerPerson.toLocaleString()} ₫
              </Text>
            </View>
          )}

          <TouchableOpacity
            style={[styles.addButton, saving && styles.buttonDisabled]}
            onPress={handleAddExpense}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color="#000" />
            ) : (
              <Text style={styles.addButtonText}>Thêm Chi Tiêu</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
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
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#999',
  },
  form: {
    padding: 20,
  },
  inputGroup: {
    marginBottom: 24,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#1a1a1a',
    padding: 15,
    borderRadius: 8,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#333',
    color: '#fff',
  },
  paidByCard: {
    backgroundColor: '#1a1a1a',
    padding: 15,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#333',
  },
  paidByText: {
    color: '#fff',
    fontSize: 16,
  },
  membersGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  memberChip: {
    backgroundColor: '#1a1a1a',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#333',
  },
  memberChipSelected: {
    backgroundColor: '#fff',
    borderColor: '#fff',
  },
  memberChipText: {
    color: '#999',
    fontSize: 14,
    fontWeight: '500',
  },
  memberChipTextSelected: {
    color: '#000',
  },
  infoBox: {
    backgroundColor: '#1a1a1a',
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#333',
    marginBottom: 24,
    alignItems: 'center',
  },
  infoLabel: {
    fontSize: 12,
    color: '#999',
    marginBottom: 4,
  },
  infoAmount: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  addButton: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonDisabled: {
    backgroundColor: '#333',
  },
  addButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: '600',
  },
});
