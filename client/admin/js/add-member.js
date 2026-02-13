document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("token");
  const nameInput = document.getElementById("nameInput");
  const emailInput = document.getElementById("emailInput");
  const phoneInput = document.getElementById("phoneInput");
  const puneInput = document.getElementById("puneInput");
  const mizoramInput = document.getElementById("mizoramInput");
  const awmSelect = document.getElementById("awmSelect");
  const awmOtherInput = document.getElementById("awmOtherInput");
  const tunaSelect = document.getElementById("tunaSelect");
  const statusInput = document.getElementById("statusInput");
  const passwordInput = document.getElementById("passwordInput");
  const registerBtn = document.getElementById("registerMemberBtn");
  const feedback = document.getElementById("registerFeedback");

  const authHeaders = (json = false) => {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (json) headers["Content-Type"] = "application/json";
    return headers;
  };

  const toggleOtherField = () => {
    if (awmSelect.value === "Others") {
      awmOtherInput.classList.remove("hidden");
      awmOtherInput.focus();
    } else {
      awmOtherInput.classList.add("hidden");
      awmOtherInput.value = "";
    }
  };

  const clearForm = () => {
    nameInput.value = "";
    emailInput.value = "";
    phoneInput.value = "";
    puneInput.value = "";
    mizoramInput.value = "";
    awmSelect.value = "";
    awmOtherInput.value = "";
    awmOtherInput.classList.add("hidden");
    tunaSelect.value = "";
    statusInput.value = "active";
    passwordInput.value = "";
  };

  const getReason = () => {
    return awmSelect.value === "Others" ? awmOtherInput.value.trim() : awmSelect.value;
  };

  const registerMember = async () => {
    const payload = {
      name: nameInput.value.trim(),
      email: emailInput.value.trim(),
      phone: phoneInput.value.trim(),
      puneAddress: puneInput.value.trim(),
      mizoramAddress: mizoramInput.value.trim(),
      reason: getReason(),
      tunaStatus: tunaSelect.value,
      password: passwordInput.value
    };
    if (!payload.name || !payload.email || !payload.phone || !payload.puneAddress || !payload.mizoramAddress || !payload.reason || !payload.tunaStatus || !payload.password) {
      feedback.textContent = "Fill all fields before registering a member.";
      feedback.style.color = "#b91c1c";
      return;
    }

    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: authHeaders(true),
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) {
        feedback.textContent = data.msg || "Failed to register member.";
        feedback.style.color = "#b91c1c";
        return;
      }

      if (statusInput?.value === "inactive") {
        await fetch("/api/member/profile", {
          method: "PUT",
          headers: authHeaders(true),
          body: JSON.stringify({ email: payload.email, status: "inactive" })
        });
      }

      feedback.textContent = data.msg || "Member registered successfully.";
      feedback.style.color = "#166534";
      clearForm();
    } catch (err) {
      console.error(err);
      feedback.textContent = "Server error while registering member.";
      feedback.style.color = "#b91c1c";
    }
  };

  if (awmSelect && awmOtherInput) {
    awmSelect.addEventListener("change", toggleOtherField);
  }
  if (registerBtn) {
    registerBtn.addEventListener("click", registerMember);
  }
});
