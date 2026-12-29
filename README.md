# WebGIS 3D KATUNG

Xem ảnh trực giao, địa hình và point cloud của dự án trên trình duyệt.

## Chạy lần đầu

Cần Docker Desktop đang mở. Chạy trong Git Bash, tại thư mục dự án:

```bash
cp -n .env.example .env     # không ghi đè file cũ; rồi đổi mật khẩu trong .env
bash scripts/make-certs.sh  # tạo chứng chỉ HTTPS tự ký
```

## Mở ứng dụng

```powershell
docker compose up -d --build --wait
```

Mở https://localhost. Chứng chỉ là tự ký nên trình duyệt sẽ cảnh báo: chọn **Nâng cao** rồi **Tiếp tục truy cập**.

Dữ liệu hiển thị phải được xử lý và nạp vào Docker từ trước; các lệnh trên không tạo dữ liệu.

## Dừng ứng dụng

```powershell
docker compose down
```

Lệnh này giữ nguyên dữ liệu. **Không thêm `-v`**: tùy chọn đó xóa toàn bộ dữ liệu đã xử lý và cơ sở dữ liệu.

## Sửa giao diện

Giữ các dịch vụ trên đang chạy, rồi trong thư mục `frontend`:

```powershell
pnpm install
pnpm dev
```

Mở http://localhost:5173. Chạy test bằng `pnpm exec playwright test`.

## Khi có lỗi

| Hiện tượng | Cách xử lý |
| --- | --- |
| "Không tải được thông tin dự án" | Xem `docker compose ps`; `backend` và `db` phải là `healthy` |
| Không mở được trang | Kiểm tra Docker Desktop đã mở, cổng 80 và 443 không bị chương trình khác dùng |
| Cần xem chi tiết lỗi | `docker compose logs --tail 50 backend nginx` |
