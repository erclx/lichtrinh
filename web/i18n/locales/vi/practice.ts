import type { Messages } from '@/i18n/resources'

export const practice = {
  bar: 'Đang ở chế độ tập · thay đổi ở đây không chạm kế hoạch thật',
  exit: 'Thoát',
  open: 'Mở chuyến tập',
  replay: 'Xem lại hướng dẫn',
  reset: 'Làm lại chuyến tập',
  resetTitle: 'Xoá hết chuyến tập của bạn?',
  resetBody:
    'Mọi hoạt động, cuộc trò chuyện và lịch sử trong chuyến tập sẽ về như ban đầu. Kế hoạch thật không bị chạm.',
  resetConfirm: 'Làm lại chuyến tập',
  resetting: 'Đang làm lại…',
  keep: 'Giữ lại',
  resetDone: 'Chuyến tập đã về như ban đầu',
  cardTitle: 'Xem hướng dẫn nhanh?',
  cardBody: 'Bốn bước trên chuyến tập, không chạm kế hoạch thật.',
  cardStart: 'Bắt đầu',
  cardDismiss: 'Ẩn gợi ý',
  tryPractice: 'Thử trên chuyến tập',
  stepTitle: 'Bước {{step}}/{{total}} · {{title}}',
  progress: 'Bước {{step}} trên {{total}}',
  steps: {
    add: {
      title: 'Thêm bằng tay',
      body: 'Chạm Thêm, đặt tên, rồi Lưu. Đây là chuyến tập nên cứ thử thoải mái.',
    },
    undo: {
      title: 'Hoàn tác',
      body: 'Mọi thay đổi đều hoàn tác được. Bấm Hoàn tác trên thông báo vừa hiện.',
    },
    talk: {
      title: 'Nói với trợ lý',
      body: 'Chạm ô trợ lý, rồi nói hoặc nhắn, ví dụ “thêm phở sáng mai lúc 7 giờ”.',
    },
    talkOff: {
      title: 'Trợ lý đang tắt',
      body: 'Bước này sẽ mở khi máy tính ở nhà bật. Bạn cứ đi tiếp.',
    },
    check: {
      title: 'Đồng hồ đánh dấu xong',
      body: 'Khi một hoạt động hết giờ, ứng dụng tự đánh dấu xong. Nếu sai, bấm vòng tròn để sửa.',
    },
  },
  doneTitle: 'Xong hướng dẫn',
  doneBody:
    'Bạn đã thử hết. Ở lại chuyến tập bao lâu cũng được, hoặc thoát về kế hoạch thật.',
  next: 'Tiếp',
  finish: 'Xong',
  skip: 'Bỏ qua',
  skipTutorial: 'Bỏ qua hướng dẫn',
  exitPractice: 'Thoát chế độ tập',
  stay: 'Ở lại tập',
} satisfies Messages['practice']
