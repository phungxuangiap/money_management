import { db } from '@/config/firebase';
import { useAuth } from '@/context/AuthContext';
import { Expense, Group } from '@/types/group';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { deleteDoc, doc, getDoc, updateDoc } from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';

export default function ExpenseDetailScreen() {
  const { id, expenseId } = useLocalSearchParams();
  const [expense, setExpense] = useState<Expense | null>(null);
  const [group, setGroup] = useState<Group | null>(null);
  const [loading, setLoading] = useState(true);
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
        setExpense({ id: expenseDoc.id, ...expenseDoc.data() } as Expense);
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

  const toggleSettled = async () => {
    if (!expense) return;

    try {
      await updateDoc(doc(db, 'expenses', expenseId as string), {
        settled: !expense.settled,
      });

      setExpense({ ...expense, settled: !expense.settled });
      Alert.alert('Thành công', expense.settled ? 'Đã đánh dấu chưa thanh toán' : 'Đã đánh dấu đã thanh toán');
    } catch (error) {
      console.error('Error updating expense:', error);
      Alert.alert('Lỗi', 'Không thể cập nhật trạng thái');
    }
  };

  const handleDelete = async () => {
    Alert.alert(
      'Xác nhận xóa',
      'Bạn có chắc chắn muốn xóa hóa đơn này?',
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteDoc(doc(db, 'expenses', expenseId as string));
              Alert.alert('Thành công', 'Đã xóa hóa đơn');
              router.back();
            } catch (error) {
              console.error('Error deleting expense:', error);
              Alert.alert('Lỗi', 'Không thể xóa hóa đơn');
            }
          },
        },
      ]
    );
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

  const paidByMember = group.members.find(m => m.userId === expense.paidBy);
  const shareAmount = expense.amount / expense.splitAmong.length;
  const isCreator = expense.paidBy === user?.uid;

  return (
    <ScrollView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backText}>← Quay lại</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Chi tiết hóa đơn</Text>
      </View>

      {/* Expense Info */}
      <View style={styles.section}>
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.headerLeft}>
              <Text style={styles.expenseTitle}>{expense.description}</Text>
              {expense.settled && (
                <View style={styles.settledBadge}>
                  <Text style={styles.settledBadgeText}>✓ Đã thanh toán</Text>
                </View>
              )}
            </View>
          </View>
          
          <View style={styles.amountContainer}>
            <Text style={styles.amountLabel}>Tổng chi tiêu</Text>
            <Text style={styles.amountValue}>
              {expense.amount.toLocaleString()} ₫
            </Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Người chi trả</Text>
            <Text style={styles.infoValue}>{paidByMember?.displayName || 'Unknown'}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Ngày tạo</Text>
            <Text style={styles.infoValue}>
              {new Date(expense.date).toLocaleDateString('vi-VN', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Text>
          </View>
        </View>
      </View>

      {/* Split Details */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Chia cho {expense.splitAmong.length} người</Text>
        {expense.splitAmong.map((userId, index) => {
          const member = group.members.find(m => m.userId === userId);
          return (
            <View key={index} style={styles.memberCard}>
              <View style={styles.memberInfo}>
                <Text style={styles.memberName}>{member?.displayName || 'Unknown'}</Text>
                <Text style={styles.memberEmail}>{member?.email || ''}</Text>
              </View>
              <Text style={styles.memberAmount}>
                {shareAmount.toLocaleString()} ₫
              </Text>
            </View>
          );
        })}
      </View>

      {/* Actions */}
      <View style={styles.section}>
        {isCreator && (
          <>
            <TouchableOpacity
              style={styles.editButton}
              onPress={() => router.push(`/group/${id}/expense/edit/${expenseId}` as any)}
            >
              <Text style={styles.editButtonText}>Chỉnh sửa hóa đơn</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionButton, expense.settled && styles.actionButtonSecondary]}
              onPress={toggleSettled}
            >
              <Text style={[styles.actionButtonText, expense.settled && styles.actionButtonTextSecondary]}>
                {expense.settled ? 'Đánh dấu chưa thanh toán' : 'Đánh dấu đã thanh toán'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.deleteButton}
              onPress={handleDelete}
            >
              <Text style={styles.deleteButtonText}>Xóa hóa đơn</Text>
            </TouchableOpacity>
          </>
        )}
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
  section: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 16,
  },
  card: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: '#333',
  },
  cardHeader: {
    marginBottom: 20,
  },
  headerLeft: {
    flex: 1,
  },
  expenseTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  settledBadge: {
    backgroundColor: '#4ade80',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  settledBadgeText: {
    fontSize: 12,
    color: '#000',
    fontWeight: '600',
  },
  amountContainer: {
    backgroundColor: '#000',
    padding: 16,
    borderRadius: 8,
    marginBottom: 16,
    alignItems: 'center',
  },
  amountLabel: {
    fontSize: 12,
    color: '#999',
    marginBottom: 4,
  },
  amountValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  infoLabel: {
    fontSize: 14,
    color: '#999',
  },
  infoValue: {
    fontSize: 14,
    color: '#fff',
    fontWeight: '600',
  },
  memberCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#333',
    marginBottom: 12,
  },
  memberInfo: {
    flex: 1,
  },
  memberName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  memberEmail: {
    fontSize: 14,
    color: '#999',
  },
  memberAmount: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#4ade80',
  },
  editButton: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 12,
  },
  editButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: '600',
  },
  actionButton: {
    backgroundColor: '#4ade80',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 12,
  },
  actionButtonSecondary: {
    backgroundColor: '#333',
    borderWidth: 1,
    borderColor: '#666',
  },
  actionButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: '600',
  },
  actionButtonTextSecondary: {
    color: '#fff',
  },
  deleteButton: {
    backgroundColor: 'transparent',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#f87171',
  },
  deleteButtonText: {
    color: '#f87171',
    fontSize: 16,
    fontWeight: '600',
  },
});
