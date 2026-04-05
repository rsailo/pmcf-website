document.getElementById("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const identifier = document.getElementById("identifier").value.trim();
  const password = document.getElementById("password").value;

  const payload = {
    password,
  };

  if (identifier.includes("@")) {
    payload.email = identifier;
  } else {
    payload.phone = identifier;
  }

  try {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const data = await res.json();

    // ❌ Login failed
    if (!res.ok) {
      alert(data.msg || "Login failed");
      return;
    }

    /* ================= DEBUG (REMOVE LATER) ================= */
    console.log("LOGIN RESPONSE:", data);

    /* ================= STORE AUTH ================= */
    localStorage.setItem("token", data.token);
    if (data.email) {
      localStorage.setItem("memberEmail", data.email);
    } else {
      localStorage.removeItem("memberEmail");
    }

    localStorage.setItem(
      "user",
      JSON.stringify({
        id: data.id,
        name: data.name,
        email: data.email,
        role: data.role,
        designation: data.designation,
        term: data.term,
        phone: data.phone,
        permissions: data.permissions || [],
        photo: data.photo || null
      })
    );

    /* ================= NORMALIZE ROLE ================= */
    // keep the saved role normalized so downstream redirects behave predictably
    const normalizedRole = (data.role || "").toLowerCase();

    /* ================= REDIRECT ================= */
    const hasAdminPermission =
      Array.isArray(data.permissions) && data.permissions.includes("Admin Dashboard");
    if (normalizedRole.includes("admin") || hasAdminPermission) {
      // SuperAdmin / admin / super_admin / SuperAdmin-created users with Admin Dashboard access
      window.location.href = "/admin/admin.html";
    } else {
      window.location.href = "/index.html";
    }

  } catch (err) {
    console.error(err);
    alert("Server not reachable");
  }
});
