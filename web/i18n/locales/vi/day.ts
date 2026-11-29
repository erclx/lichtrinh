import type { Messages } from '@/i18n/resources'

export const day = {
  add: 'Thêm',
  addOn: 'Thêm hoạt động vào {{date}}',
  tripDay: '{{trip}} · Ngày {{number}} / {{total}}',
  estimated: 'Dự tính',
  empty: 'Chưa có hoạt động nào hôm này.',
  happeningNow: 'Đang diễn ra',
  timeLeft: 'còn {{duration}}',
  done: 'Xong',
  next: 'Tiếp theo',
  doneFold: 'Đã xong: {{titles}}',
  showDone: 'hiện',
  hideDone: 'ẩn',
  check: 'Đánh dấu xong “{{title}}”',
  uncheck: 'Bỏ đánh dấu xong “{{title}}”',
  checkConflict:
    'Hoạt động này vừa được cập nhật. Xem lại vòng tròn rồi bấm lại nếu cần.',
  notDone: 'chưa xong',
  daysLabel: 'Các ngày',
  today: 'Hôm nay',
  previousDay: 'Ngày trước',
  nextDay: 'Ngày sau',
  loadFailed: 'Chưa tải được ngày này.',
  notInTrip: 'Ngày này không nằm trong chuyến đi.',
  outsideTrips: 'Ngày này không thuộc chuyến đi nào.',
} satisfies Messages['day']
