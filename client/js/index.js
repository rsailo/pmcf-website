document.addEventListener("DOMContentLoaded", async () => {
  const authArea = document.getElementById("authArea");

  const userRaw = localStorage.getItem("user");
  let email = localStorage.getItem("memberEmail");
  if (!email && userRaw) {
    try {
      const user = JSON.parse(userRaw);
      email = user.email || "";
    } catch (err) {
      email = "";
    }
  }

  /* ================= NOT LOGGED IN ================= */
  if (!email) {
    authArea.innerHTML = `
      <a href="login.html" class="login-btn">Login</a>
    `;
    return;
  }

  /* ================= FETCH MEMBER DATA ================= */
  let member;

  try {
    const res = await fetch(`/api/member/profile?email=${email}`);
    if (!res.ok) throw new Error("Failed to fetch profile");
    member = await res.json();
  } catch (err) {
    console.error(err);
    localStorage.clear();
    window.location.href = "/login.html";
    return;
  }

  const name = member.name;
  const initial = name.charAt(0).toUpperCase();

  /* ================= RENDER AUTH UI ================= */
  authArea.innerHTML = `
    <div class="auth-user" id="authUser">
      <div class="avatar-circle">${initial}</div>
      <span>Welcome, ${name}</span>

      <div class="user-dropdown">
        <a href="edit-profile.html">Edit Profile</a>
        <a href="edit-profile.html">Change Password</a>
        <a href="#" id="logoutBtn">Log Out</a>
        <a href="#" id="deleteBtn" class="danger">Delete Account</a>
      </div>
    </div>
  `;

  /* ================= DROPDOWN TOGGLE ================= */
  const authUser = document.getElementById("authUser");
  authUser.addEventListener("click", () => {
    authUser.classList.toggle("open");
  });

  /* ================= LOGOUT ================= */
  document.getElementById("logoutBtn").addEventListener("click", (e) => {
    e.stopPropagation();
    localStorage.clear();
    window.location.href = "/";
  });

  /* ================= DELETE ACCOUNT (MONGODB) ================= */
  document.getElementById("deleteBtn").addEventListener("click", async (e) => {
    e.stopPropagation();

    const confirmDelete = confirm(
      "⚠️ This will permanently delete your account.\nThis action cannot be undone.\n\nContinue?"
    );
    if (!confirmDelete) return;

    try {
      const res = await fetch(`/api/member/delete?email=${email}`, {
        method: "DELETE"
      });

      const data = await res.json();

      alert(data.msg || "Account deleted");
      localStorage.clear();
      window.location.href = "/";
    } catch (err) {
      alert("Failed to delete account. Please try again.");
    }
  });
});
