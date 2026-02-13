document.getElementById("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  try {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ email, password })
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
    localStorage.setItem("memberEmail", data.email);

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
    const role = (data.role || "").toLowerCase();

    /* ================= REDIRECT ================= */
    if (role.includes("admin")) {
      // SuperAdmin / admin / super_admin
      window.location.href = "/admin/admin.html";
    } else if (role === "user") {
      window.location.href = "/admin/admin.html";
    } else {
      window.location.href = "/index.html";
    }

  } catch (err) {
    console.error(err);
    alert("Server not reachable");
  }
});
