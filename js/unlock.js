// Passphrase screen (mode B). The decrypted bundle lives in memory only.
import { fetchEnvelope, unlock } from './loader.js';
import { BadPassword } from './crypto.js';

export function showUnlock(root, onDone) {
  root.hidden = false;
  root.innerHTML = `
    <form novalidate>
      <span class="mark" aria-hidden="true"><svg><use href="#i-lock"/></svg></span>
      <h1>Micro K14 · Ôn tập</h1>
      <p>Nội dung được mã hoá. Nhập mật khẩu để mở; mật khẩu chỉ dùng trên máy này và không được lưu.</p>
      <div class="field">
        <label for="pass">Mật khẩu</label>
        <input id="pass" name="pass" type="password" autocomplete="current-password" required autofocus>
      </div>
      <p class="err" role="alert" aria-live="assertive"></p>
      <button class="btn primary" type="submit">Mở nội dung</button>
      <p class="fine">Mỗi lần mở tab mới cần nhập lại. Quên mật khẩu thì hỏi người chia sẻ trang.</p>
    </form>`;
  const form = root.querySelector('form');
  const input = form.pass;
  const err = form.querySelector('.err');
  const btn = form.querySelector('button');
  let envelope = null;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pass = input.value;
    if (!pass) { err.textContent = 'Hãy nhập mật khẩu.'; input.focus(); return; }
    btn.disabled = true; btn.textContent = 'Đang giải mã…'; err.textContent = '';
    try {
      envelope ||= await fetchEnvelope();
      await unlock(envelope, pass);
      input.value = '';
      root.hidden = true; root.innerHTML = '';
      onDone();
    } catch (ex) {
      err.textContent = ex instanceof BadPassword
        ? 'Sai mật khẩu. Kiểm tra lại (phân biệt hoa thường) rồi thử lần nữa.'
        : /MISSING_ENVELOPE/.test(ex.message)
          ? 'Không tải được tệp nội dung. Kiểm tra mạng rồi tải lại trang.'
          : 'Không mở được nội dung (tệp hỏng hoặc trình duyệt quá cũ).';
      input.select();
    } finally {
      btn.disabled = false; btn.textContent = 'Mở nội dung';
    }
  });
}
