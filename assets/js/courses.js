/* ============================================================
   DANH SÁCH CHƯƠNG TRÌNH & BÀI HỌC
   Thêm bài mới = thêm 1 dòng { ... } vào mảng "lessons" của chương trình tương ứng.
   LƯU Ý: giữa 2 bài phải có dấu phẩy "," ; bài cuối cùng KHÔNG cần dấu phẩy.
   Chỉ khai báo bài khi file html của bài đó đã được upload (nếu không bấm vào sẽ báo 404).
   ============================================================ */
window.COBI_COURSES = {
  msutong: {
    name: 'Msutong',
    han: '汉',
    sub: 'Hán ngữ toàn diện – Khóa sơ cấp 1',
    lessons: [
       { book: 'Quyển 2', no: 7, han: '你是跟谁一起去的？', title: 'Bạn đi cùng ai?', url: 'lessons/msutong/q2-bai7.html' },
      { book: 'Quyển 2', no: 8, han: '你会做菜吗？', title: 'Bạn biết nấu ăn không?', url: 'lessons/msutong/q2-bai8.html' },
      { book: 'Quyển 2', no: 9, han: '你看过熊猫了吗？', title: 'Bạn nhìn thấy gấu trúc chưa?', url: 'lessons/msutong/q2-bai9.html' },
        { book: 'Quyển 2', no: 10, han: '给您添麻烦了', title: 'Làm phiền bạn rồi', url: 'lessons/msutong/q2-bai10.html' }
    ]
  },
  hsk3: {
    name: 'HSK 3 chuẩn 3.0',
    han: '三',
    sub: 'Luyện thi & giáo trình HSK 3 theo chuẩn mới 3.0',
    lessons: [
      { book: 'HSK 3', no: 14, han: '这本书被别人借走了', title: 'Quyển sách này bị người khác mượn mất rồi', url: 'lessons/hsk3/b14.html' },
      { book: 'HSK 3', no: 15, han: '我是半个南京人', title: 'Em là một nửa người Nam Kinh', url: 'lessons/hsk3/b15.html' },
       { book: 'HSK 3', no: 16, han: '我听说有的熊猫出国了', title: 'Con nghe nói có gấu trúc đã ra nước ngoài ', url: 'lessons/hsk3/b16.html' },
       { book: 'HSK 3', no: 17, han: '我要多向认真的人学习', title: 'Mình phải học hỏi từ những người chăm chỉ', url: 'lessons/hsk3/b17.html' },
   { book: 'HSK 3', no: 18, han: '我学会了包饺子', title: 'Cháu học được cách gói sủi cảo rồi', url: 'lessons/hsk3/b18.html' }
    ]
  },
  hsk4: {
    name: 'HSK 4 chuẩn 3.0',
    han: '四',
    sub: 'Luyện thi & giáo trình HSK 4 theo chuẩn mới 3.0',
    lessons: []
  },
  giaotiep: {
    name: 'Giao tiếp',
    han: '说',
    sub: 'Tiếng Trung giao tiếp theo chủ đề',
    lessons: []
  }
};
