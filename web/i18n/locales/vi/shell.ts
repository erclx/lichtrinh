import type { Messages } from '@/i18n/resources'

export const shell = {
  back: 'Quay lại',
  notFoundTitle: 'Không tìm thấy trang',
  notFoundBody: 'Không có gì ở địa chỉ này.',
  goToday: 'Về Hôm nay',
  unreachableTitle: 'Không kết nối được',
  unreachableBody:
    'Kiểm tra mạng rồi thử lại. Nếu vẫn không được, nhắn cho quản trị viên.',
  retry: 'Thử lại',
  loading: 'Đang tải',
  resizeNav: 'Đổi độ rộng thanh bên',
  resizeChat: 'Đổi độ rộng khung trò chuyện',
  profileLabel: '{{name}}, menu tài khoản',
  adminGroup: 'Quản trị',
  preferencesGroup: 'Tùy chọn',
  allTrips: 'Tất cả chuyến đi ({{count}})',
} satisfies Messages['shell']
