document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("token");
  const nameInput = document.getElementById("nameInput");
  const emailInput = document.getElementById("emailInput");
  const phoneInput = document.getElementById("phoneInput");
  const dobInput = document.getElementById("dobInput");
  const parentNameInput = document.getElementById("parentNameInput");
  const parentContactInput = document.getElementById("parentContactInput");
  const emergencyContactNameInput = document.getElementById("emergencyContactNameInput");
  const emergencyContactNumberInput = document.getElementById("emergencyContactNumberInput");
  const puneInput = document.getElementById("puneInput");
  const mizoramInput = document.getElementById("mizoramInput");
  const puneSinceDateInput = document.getElementById("puneSinceDateInput");
  const awmSelect = document.getElementById("awmSelect");
  const awmOtherInput = document.getElementById("awmOtherInput");
  const awmOtherField = document.getElementById("awmOtherField");
  const pmcfProgramRoleOtherToggle = document.getElementById("pmcfProgramRoleOtherToggle");
  const pmcfProgramRoleOtherInput = document.getElementById("pmcfProgramRoleOtherInput");
  const pmcfProgramRoleOtherField = document.getElementById("pmcfProgramRoleOtherField");
  const tunaSelect = document.getElementById("tunaSelect");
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
      if (awmOtherField) awmOtherField.classList.remove("hidden");
      awmOtherInput.focus();
    } else {
      awmOtherInput.classList.add("hidden");
      if (awmOtherField) awmOtherField.classList.add("hidden");
      awmOtherInput.value = "";
    }
  };

  const toggleProgramRoleOtherField = () => {
    if (pmcfProgramRoleOtherToggle?.checked) {
      pmcfProgramRoleOtherInput.classList.remove("hidden");
      if (pmcfProgramRoleOtherField) pmcfProgramRoleOtherField.classList.remove("hidden");
    } else {
      pmcfProgramRoleOtherInput.classList.add("hidden");
      if (pmcfProgramRoleOtherField) pmcfProgramRoleOtherField.classList.add("hidden");
      pmcfProgramRoleOtherInput.value = "";
    }
  };

  const getProgramRoles = () => {
    const selectedProgramRoles = Array.from(document.querySelectorAll('input[name="pmcfProgramRoles"]:checked'))
      .map((input) => input.value)
      .filter((value) => value !== "__other__");

    if (pmcfProgramRoleOtherToggle?.checked) {
      const otherRole = pmcfProgramRoleOtherInput.value.trim();
      if (!otherRole) return null;
      selectedProgramRoles.push(otherRole);
    }

    return selectedProgramRoles;
  };

  const clearForm = () => {
    nameInput.value = "";
    emailInput.value = "";
    phoneInput.value = "";
    if (dobInput) dobInput.value = "";
    if (parentNameInput) parentNameInput.value = "";
    if (parentContactInput) parentContactInput.value = "";
    if (emergencyContactNameInput) emergencyContactNameInput.value = "";
    if (emergencyContactNumberInput) emergencyContactNumberInput.value = "";
    puneInput.value = "";
    mizoramInput.value = "";
    if (puneSinceDateInput) puneSinceDateInput.value = "";
    awmSelect.value = "";
    awmOtherInput.value = "";
    awmOtherInput.classList.add("hidden");
    if (awmOtherField) awmOtherField.classList.add("hidden");
    document.querySelectorAll('input[name="pmcfProgramRoles"]').forEach((input) => {
      input.checked = false;
    });
    if (pmcfProgramRoleOtherInput) pmcfProgramRoleOtherInput.value = "";
    if (pmcfProgramRoleOtherInput) pmcfProgramRoleOtherInput.classList.add("hidden");
    if (pmcfProgramRoleOtherField) pmcfProgramRoleOtherField.classList.add("hidden");
    tunaSelect.value = "";
    passwordInput.value = "";
  };

  const getReason = () => {
    return awmSelect.value === "Others" ? awmOtherInput.value.trim() : awmSelect.value;
  };

  const registerMember = async () => {
    const pmcfProgramRoles = getProgramRoles();
    const payload = {
      name: nameInput.value.trim(),
      email: emailInput.value.trim(),
      phone: phoneInput.value.trim(),
      dateOfBirth: dobInput?.value || undefined,
      parentName: parentNameInput?.value.trim() || undefined,
      parentContact: parentContactInput?.value.trim() || undefined,
      emergencyContactName: emergencyContactNameInput?.value.trim() || undefined,
      emergencyContactNumber: emergencyContactNumberInput?.value.trim() || undefined,
      puneAddress: puneInput.value.trim(),
      mizoramAddress: mizoramInput.value.trim(),
      puneSinceDate: puneSinceDateInput?.value || undefined,
      reason: getReason(),
      tunaStatus: tunaSelect.value,
      pmcfProgramRoles,
      password: passwordInput.value
    };
    if (!payload.name || !payload.email || !payload.phone || !payload.dateOfBirth || !payload.parentName || !payload.parentContact || !payload.emergencyContactName || !payload.emergencyContactNumber || !payload.puneAddress || !payload.mizoramAddress || !payload.puneSinceDate || !payload.reason || !payload.tunaStatus || !payload.password) {
      feedback.textContent = "Fill all fields before registering a member.";
      feedback.style.color = "#b91c1c";
      return;
    }
    if (!pmcfProgramRoles) {
      feedback.textContent = "Please enter the other PMCF role.";
      feedback.style.color = "#b91c1c";
      return;
    }
    if (!pmcfProgramRoles.length) {
      feedback.textContent = "Please select at least one PMCF program role.";
      feedback.style.color = "#b91c1c";
      return;
    }

    try {
      const res = await fetch("/api/auth/register", {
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
  if (pmcfProgramRoleOtherToggle) {
    pmcfProgramRoleOtherToggle.addEventListener("change", toggleProgramRoleOtherField);
  }
  if (registerBtn) {
    registerBtn.addEventListener("click", registerMember);
  }
});
