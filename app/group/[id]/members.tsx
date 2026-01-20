import { db } from '@/config/firebase';
import { useAuth } from '@/context/AuthContext';
import { Group, Invitation } from '@/types/group';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { addDoc, collection, doc, getDoc, getDocs, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';

export default function MembersScreen() {
  const { id } = useLocalSearchParams();
  const [group, setGroup] = useState<Group | null>(null);
  const [loading, setLoading] = useState(true);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviting, setInviting] = useState(false);
  const [inviteModalVisible, setInviteModalVisible] = useState(false);
  const { user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    loadGroup();
  }, [id]);

  const loadGroup = async () => {
    try {
      const groupDoc = await getDoc(doc(db, 'groups', id as string));
      if (groupDoc.exists()) {
        setGroup({ id: groupDoc.id, ...groupDoc.data() } as Group);
      }
    } catch (error) {
      console.error('Error loading group:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleInviteMember = async () => {
    if (!inviteEmail.trim()) {
      Alert.alert('Lỗi', 'Vui lòng nhập email');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(inviteEmail)) {
      Alert.alert('Lỗi', 'Email không hợp lệ');
      return;
    }

    if (!user || !group) return;

    // Check if user is already a member
    const isMember = group.members.some((m) => m.email === inviteEmail.trim());
    if (isMember) {
      Alert.alert('Lỗi', 'Email này đã là thành viên của nhóm');
      return;
    }

    setInviting(true);
    try {
      // Check if invitation already exists
      const invitationsRef = collection(db, 'invitations');
      const q = query(
        invitationsRef,
        where('groupId', '==', id),
        where('email', '==', inviteEmail.trim()),
        where('status', '==', 'pending')
      );
      const existingInvites = await getDocs(q);

      if (!existingInvites.empty) {
        Alert.alert('Thông báo', 'Lời mời đã được gửi đến email này');
        setInviting(false);
        return;
      }

      // Create invitation
      const invitationData: Omit<Invitation, 'id'> = {
        groupId: id as string,
        email: inviteEmail.trim(),
        invitedBy: user.uid,
        invitedByName: user.displayName || 'User',
        status: 'pending',
        createdAt: serverTimestamp() as any,
      };

      await addDoc(invitationsRef, invitationData);

      Alert.alert(
        'Thành công',
        `Đã gửi lời mời đến ${inviteEmail}. Họ cần đăng nhập với email này và vào mục "Lời mời" để chấp nhận.`
      );
      setInviteEmail('');
      setInviteModalVisible(false);
    } catch (error) {
      console.error('Error inviting member:', error);
      Alert.alert('Lỗi', 'Không thể gửi lời mời. Vui lòng thử lại.');
    } finally {
      setInviting(false);
    }
  };

  const handleToggleRole = async (memberUserId: string, currentRole: 'admin' | 'member') => {
    if (!group) return;

    const newRole = currentRole === 'admin' ? 'member' : 'admin';
    
    Alert.alert(
      'Xác nhận',
      `Bạn có chắc chắn muốn thay đổi vai trò thành viên thành "${newRole === 'admin' ? 'Quản trị viên' : 'Thành viên'}"?`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xác nhận',
          onPress: async () => {
            try {
              const updatedMembers = group.members.map(m => 
                m.userId === memberUserId ? { ...m, role: newRole } : m
              );

              await updateDoc(doc(db, 'groups', id as string), {
                members: updatedMembers,
              });

              setGroup({ ...group, members: updatedMembers });
              Alert.alert('Thành công', 'Đã cập nhật vai trò thành viên');
            } catch (error) {
              console.error('Error updating member role:', error);
              Alert.alert('Lỗi', 'Không thể cập nhật vai trò');
            }
          },
        },
      ]
    );
  };

  const handleRemoveMember = async (memberUserId: string, memberName: string) => {
    if (!group) return;

    // Check if trying to remove the last admin
    const adminCount = group.members.filter(m => m.role === 'admin').length;
    const memberToRemove = group.members.find(m => m.userId === memberUserId);
    
    if (memberToRemove?.role === 'admin' && adminCount === 1) {
      Alert.alert('Lỗi', 'Không thể xóa quản trị viên duy nhất của nhóm');
      return;
    }

    Alert.alert(
      'Xác nhận xóa',
      `Bạn có chắc chắn muốn xóa "${memberName}" khỏi nhóm?`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa',
          style: 'destructive',
          onPress: async () => {
            try {
              const updatedMembers = group.members.filter(m => m.userId !== memberUserId);

              await updateDoc(doc(db, 'groups', id as string), {
                members: updatedMembers,
              });

              setGroup({ ...group, members: updatedMembers });
              Alert.alert('Thành công', 'Đã xóa thành viên khỏi nhóm');
            } catch (error) {
              console.error('Error removing member:', error);
              Alert.alert('Lỗi', 'Không thể xóa thành viên');
            }
          },
        },
      ]
    );
  };

  const isAdmin = group?.members.some(
    (m) => m.userId === user?.uid && m.role === 'admin'
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator size="large" color="#fff" />
      </View>
    );
  }

  if (!group) {
    return null;
  }

  return (
    <ScrollView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backText}>← Quay lại</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Thành viên nhóm</Text>
        <Text style={styles.subtitle}>{group.name}</Text>
      </View>

      <View style={styles.content}>
        <Text style={styles.sectionTitle}>Tất cả thành viên ({group.members.length})</Text>
        
        {group.members.map((member, index) => (
          <View key={index} style={styles.memberCard}>
            <View style={styles.memberInfo}>
              <Text style={styles.memberName}>{member.displayName}</Text>
              <Text style={styles.memberEmail}>{member.email}</Text>
              {member.userId === user?.uid && (
                <Text style={styles.youTag}>(Bạn)</Text>
              )}
            </View>
            <View style={styles.memberActions}>
              <View style={styles.memberRole}>
                <Text style={[styles.roleTag, member.role === 'admin' && styles.adminTag]}>
                  {member.role === 'admin' ? 'Quản trị viên' : 'Thành viên'}
                </Text>
              </View>
              {isAdmin && member.userId !== user?.uid && (
                <View style={styles.actionButtons}>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => handleToggleRole(member.userId, member.role)}
                  >
                    <Text style={styles.actionButtonText}>
                      {member.role === 'admin' ? '↓' : '↑'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionButton, styles.removeButton]}
                    onPress={() => handleRemoveMember(member.userId, member.displayName)}
                  >
                    <Text style={styles.removeButtonText}>✕</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>
        ))}

        {/* Invite Button */}
        {isAdmin && (
          <TouchableOpacity
            style={styles.inviteButton}
            onPress={() => setInviteModalVisible(true)}
          >
            <Text style={styles.inviteButtonText}>+ Mời thành viên mới</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Invite Member Modal */}
      <Modal
        visible={inviteModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setInviteModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Mời thành viên mới</Text>
              <TouchableOpacity onPress={() => setInviteModalVisible(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>
            
            <TextInput
              style={styles.modalInput}
              placeholder="Nhập email để mời..."
              placeholderTextColor="#666"
              value={inviteEmail}
              onChangeText={setInviteEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              editable={!inviting}
            />
            
            <Text style={styles.modalHint}>
              💡 Người được mời cần đăng nhập với email đó và vào "Lời mời" để chấp nhận
            </Text>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => setInviteModalVisible(false)}
              >
                <Text style={styles.modalCancelText}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSubmitButton, inviting && styles.buttonDisabled]}
                onPress={handleInviteMember}
                disabled={inviting}
              >
                {inviting ? (
                  <ActivityIndicator color="#000" />
                ) : (
                  <Text style={styles.modalSubmitText}>Gửi lời mời</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#999',
  },
  content: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 16,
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
  youTag: {
    fontSize: 12,
    color: '#4ade80',
    fontWeight: '600',
    marginTop: 4,
  },
  memberActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  memberRole: {},
  actionButtons: {
    flexDirection: 'row',
    gap: 6,
  },
  actionButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#4ade80',
  },
  actionButtonText: {
    fontSize: 16,
    color: '#4ade80',
    fontWeight: 'bold',
  },
  removeButton: {
    borderColor: '#f87171',
  },
  removeButtonText: {
    fontSize: 16,
    color: '#f87171',
    fontWeight: 'bold',
  },
  roleTag: {
    fontSize: 12,
    color: '#999',
    backgroundColor: '#2a2a2a',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  adminTag: {
    color: '#fff',
    backgroundColor: '#333',
  },
  inviteButton: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 20,
  },
  buttonDisabled: {
    backgroundColor: '#333',
    opacity: 0.6,
  },
  inviteButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 24,
    width: '100%',
    maxWidth: 400,
    borderWidth: 1,
    borderColor: '#333',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  modalClose: {
    fontSize: 24,
    color: '#999',
    fontWeight: 'bold',
  },
  modalInput: {
    backgroundColor: '#000',
    padding: 12,
    borderRadius: 6,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#333',
    color: '#fff',
    marginBottom: 12,
  },
  modalHint: {
    fontSize: 12,
    color: '#999',
    lineHeight: 18,
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  modalCancelButton: {
    flex: 1,
    backgroundColor: '#333',
    padding: 12,
    borderRadius: 6,
    alignItems: 'center',
  },
  modalCancelText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  modalSubmitButton: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 6,
    alignItems: 'center',
  },
  modalSubmitText: {
    color: '#000',
    fontSize: 14,
    fontWeight: '600',
  },
});
