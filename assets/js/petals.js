/* Cánh hoa rơi nhẹ – dùng chung cho trang chủ và bài giảng */
window.cobiPetals = function (host, count) {
  var box = document.createElement('div'); box.className = 'petals';
  var colors = ['#f7c9d3', '#fbe3e8', '#f3b7c5', '#fff1d0', '#f9d6a8'];
  for (var i = 0; i < (count || 16); i++) {
    var p = document.createElement('span'); p.className = 'petal';
    var r = Math.random;
    p.style.cssText = '--l:' + (r() * 100).toFixed(1) + '%;--d:' + (16 + r() * 16).toFixed(1) + 's;--dl:' + (-r() * 30).toFixed(1) +
      's;--s:' + (12 + r() * 14).toFixed(0) + 'px;--dr:' + (-120 + r() * 240).toFixed(0) + 'px;--sp:' + (180 + r() * 360).toFixed(0) +
      'deg;--sw:' + (3 + r() * 3).toFixed(1) + 's;--pc:' + colors[i % colors.length];
    p.innerHTML = '<i></i>'; box.appendChild(p);
  }
  host.insertBefore(box, host.firstChild); return box;
};
