const form = document.getElementById("registerForm");
const awmChhanSelect = document.getElementById("awmChhan");
const submitBtn = form.querySelector("button[type=submit]");

// Toggle `.has-value` on input groups so labels float correctly (works for date/select)
const attachValueListeners = () => {
  const groups = Array.from(document.querySelectorAll('.input-group'));
  groups.forEach((g) => {
    const input = g.querySelector('input, select');
    if (!input) return;
    const toggle = () => {
      const val = (input.value || '').toString().trim();
      if (val) g.classList.add('has-value');
      else g.classList.remove('has-value');
    };
    input.addEventListener('input', toggle);
    input.addEventListener('change', toggle);
    // initialize
    toggle();
  });
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', attachValueListeners);
} else {
  attachValueListeners();
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const password = document.getElementById("password").value.trim();
  const confirmPassword = document.getElementById("confirmPassword").value.trim();

  if (!password || !confirmPassword) {
    alert("Please enter and confirm your password.");
    return;
  }
  if (password !== confirmPassword) {
    alert("Passwords do not match");
    return;
  }

  const name = document.getElementById("name").value.trim();
  const email = document.getElementById("email").value.trim();
  if (!name || !email) {
    alert("Please fill required fields: name and email.");
    return;
  }

  const payload = {
    name,
    phone: document.getElementById("phone").value.trim(),
    email,
    puneAddress: document.getElementById("puneAddress").value.trim(),
    mizoramAddress: document.getElementById("mizoramAddress").value.trim(),
    dateOfBirth: document.getElementById("dob").value,
    parentName: document.getElementById("parentName").value.trim(),
    parentContact: document.getElementById("parentContact").value.trim(),
    reason: awmChhanSelect.value, // backend expects 'reason' mapped to awmChhan
    tunaStatus: document.getElementById("tunaStatus").value,
    password
  };

  try {
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Creating...";
    }

    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const data = await res.json();

    if (!res.ok) {
      alert(data.msg || "Registration failed");
      return;
    }

    alert("Registration successful. Please login.");
    window.location.href = "/login.html";

  } catch (err) {
    console.error(err);
    alert("Server error. Please try again.");
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = "Create Account";
    }
  }
});
