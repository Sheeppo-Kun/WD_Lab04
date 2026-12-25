# CineShelf – Thư viện phim cá nhân (WDLab04, Phần 2)

Chủ đề thay thế RecipeBox. HTML, CSS, JavaScript thuần; Public API: TVMaze (không cần khóa).

## Chạy
`php -S localhost:8000` (hoặc `python -m http.server 8000`, Live Server), mở http://localhost:8000.
Không mở trực tiếp bằng file://.

## Ảnh cần tự thêm
- assets/posters/spirited-away.jpg
- assets/posters/mai.jpg

(Chưa có ảnh thì card hiện khung POSTER.)

## Đối chiếu dữ liệu với đề
name=name, category=category, cuisine=country, time=duration, difficulty=age,
servings=score (thanh trượt 1–10), ingredients=cast, favorite=favorite.
Thống kê "≤ 30 phút" đổi thành "≤ 120 phút".
