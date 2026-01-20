# Firebase Authentication Setup

Ứng dụng của bạn đã được cấu hình với Firebase Authentication! 

## Các bước cần làm tiếp theo:

### 1. Cấu hình Firebase Project

1. Truy cập [Firebase Console](https://console.firebase.google.com/)
2. Tạo project mới hoặc sử dụng project có sẵn
3. Vào **Project Settings** > **General** > **Your apps**
4. Chọn **Add app** và chọn nền tảng (Web/iOS/Android)
5. Copy Firebase configuration object

### 2. Cập nhật Firebase Config

Mở file `config/firebase.ts` và thay thế các giá trị placeholder bằng thông tin thực tế từ Firebase Console:

```typescript
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_AUTH_DOMAIN",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_STORAGE_BUCKET",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};
```

### 3. Bật Email/Password Authentication

1. Trong Firebase Console, vào **Authentication** > **Sign-in method**
2. Click vào **Email/Password**
3. Bật tùy chọn **Enable**
4. Save

### 4. Cấu hình cho iOS (nếu build iOS)

Thêm vào `app.json`:

```json
{
  "expo": {
    "ios": {
      "googleServicesFile": "./GoogleService-Info.plist"
    }
  }
}
```

### 5. Cấu hình cho Android (nếu build Android)

Thêm vào `app.json`:

```json
{
  "expo": {
    "android": {
      "googleServicesFile": "./google-services.json"
    }
  }
}
```

## Cấu trúc đã tạo:

```
├── config/
│   └── firebase.ts           # Firebase configuration
├── context/
│   └── AuthContext.tsx       # Authentication context provider
├── hooks/
│   └── useProtectedRoute.ts  # Route protection hook
├── app/
│   ├── _layout.tsx          # Root layout with AuthProvider
│   ├── (auth)/
│   │   ├── login.tsx        # Login screen
│   │   └── register.tsx     # Register screen
│   └── (tabs)/
│       └── index.tsx        # Protected home screen
```

## Cách sử dụng:

### Sử dụng Auth Context trong component:

```typescript
import { useAuth } from '@/context/AuthContext';

function MyComponent() {
  const { user, signIn, signUp, signOut } = useAuth();
  
  // Your component logic
}
```

### Bảo vệ routes:

```typescript
import { useProtectedRoute } from '@/hooks/useProtectedRoute';

function ProtectedScreen() {
  useProtectedRoute(); // Tự động redirect nếu chưa đăng nhập
  
  // Your screen content
}
```

## Các tính năng đã implement:

✅ Đăng ký tài khoản mới
✅ Đăng nhập với email/password
✅ Đăng xuất
✅ Lưu trạng thái đăng nhập với AsyncStorage
✅ Route protection (tự động redirect)
✅ UI tiếng Việt
✅ Loading states
✅ Error handling

## Chạy ứng dụng:

```bash
npm start
```

## Lưu ý:

- Đảm bảo đã cấu hình Firebase Config trước khi chạy ứng dụng
- Màn hình login sẽ là màn hình đầu tiên khi chưa đăng nhập
- Sau khi đăng nhập thành công, người dùng sẽ được chuyển đến màn hình (tabs)
- Khi đăng xuất, người dùng sẽ tự động quay về màn hình login
