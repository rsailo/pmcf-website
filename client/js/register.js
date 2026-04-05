const form = document.getElementById("registerForm");
const awmChhanSelect = document.getElementById("awmChhan");
const tunaStatusSelect = document.getElementById("tunaStatus");
const otherReasonGroup = document.getElementById("otherReasonGroup");
const otherReasonInput = document.getElementById("otherReason");
const pmcfProgramRoleOtherToggle = document.getElementById("pmcfProgramRoleOtherToggle");
const pmcfProgramRoleOtherGroup = document.getElementById("pmcfProgramRoleOtherGroup");
const pmcfProgramRoleOtherInput = document.getElementById("pmcfProgramRoleOther");
const submitBtn = form.querySelector("button[type=submit]");

const toggleReasonField = () => {
  const showOther = awmChhanSelect.value === "Others";
  otherReasonGroup.style.display = showOther ? "block" : "none";
  otherReasonInput.required = showOther;
  if (!showOther) {
    otherReasonInput.value = "";
    otherReasonGroup.classList.remove("has-value");
  }
};

const toggleProgramRoleOtherField = () => {
  const showOther = pmcfProgramRoleOtherToggle.checked;
  pmcfProgramRoleOtherGroup.style.display = showOther ? "block" : "none";
  pmcfProgramRoleOtherInput.required = showOther;
  if (!showOther) {
    pmcfProgramRoleOtherInput.value = "";
    pmcfProgramRoleOtherGroup.classList.remove("has-value");
  }
};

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

  toggleReasonField();
  toggleProgramRoleOtherField();
};

awmChhanSelect.addEventListener("change", toggleReasonField);
pmcfProgramRoleOtherToggle.addEventListener("change", toggleProgramRoleOtherField);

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

  const finalReason = awmChhanSelect.value === "Others"
    ? otherReasonInput.value.trim()
    : awmChhanSelect.value;

  if (!finalReason) {
    alert("Please select your purpose of coming to Pune.");
    return;
  }

  const selectedProgramRoles = Array.from(document.querySelectorAll('input[name="pmcfProgramRoles"]:checked'))
    .map((input) => input.value)
    .filter((value) => value !== "__other__");

  if (pmcfProgramRoleOtherToggle.checked) {
    const otherProgramRole = pmcfProgramRoleOtherInput.value.trim();
    if (!otherProgramRole) {
      alert("Please enter the other PMCF program role.");
      return;
    }
    selectedProgramRoles.push(otherProgramRole);
  }

  if (!selectedProgramRoles.length) {
    alert("Please select at least one PMCF program role.");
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
    emergencyContactName: document.getElementById("emergencyContactName").value.trim(),
    emergencyContactNumber: document.getElementById("emergencyContactNumber").value.trim(),
    puneSinceDate: document.getElementById("puneSinceDate").value,
    reason: finalReason,
    tunaStatus: tunaStatusSelect.value,
    pmcfProgramRoles: selectedProgramRoles,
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
