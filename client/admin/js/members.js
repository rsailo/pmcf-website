document.addEventListener("DOMContentLoaded", () => {
  const storedUser = JSON.parse(localStorage.getItem("user") || "{}");
  const userPermissions = new Set(storedUser.permissions || []);
  const normalizedRole = String(storedUser.role || "").toLowerCase().replace(/[^a-z]/g, "");
  const isSuperAdmin = normalizedRole === "superadmin";
  const canEditMembers = isSuperAdmin || userPermissions.has("Members");

  const MAX_ROWS = 100;
  const token = localStorage.getItem("token");

  const membersBody = document.getElementById("membersBody");
  const memberSearch = document.getElementById("memberSearch");
  const awmChhanFilter = document.getElementById("awmChhanFilter");
  const tunaStatusFilter = document.getElementById("tunaStatusFilter");
  const tableNote = document.getElementById("tableNote");
  const paginationLabel = document.getElementById("paginationLabel");
  const prevPageBtn = document.getElementById("prevPageBtn");
  const nextPageBtn = document.getElementById("nextPageBtn");

  const totalMembersEl = document.getElementById("totalMembers");
  const presentMembersEl = document.getElementById("presentMembers");
  const leftMembersEl = document.getElementById("leftMembers");
  const lastUpdatedEl = document.getElementById("lastUpdated");

  const modal = document.getElementById("memberModal");
  const modalCloseBtn = document.getElementById("modalCloseBtn");
  const modalCancelBtn = document.getElementById("modalCancelBtn");
  const saveEditBtn = document.getElementById("saveEditBtn");

  const editName = document.getElementById("editName");
  const editPhone = document.getElementById("editPhone");
  const editPune = document.getElementById("editPune");
  const editMizoram = document.getElementById("editMizoram");
  const editDob = document.getElementById("editDob");
  const editParentName = document.getElementById("editParentName");
  const editParentContact = document.getElementById("editParentContact");
  const editEmergencyContactName = document.getElementById("editEmergencyContactName");
  const editEmergencyContactNumber = document.getElementById("editEmergencyContactNumber");
  const editAwm = document.getElementById("editAwm");
  const editAwmOther = document.getElementById("editAwmOther");
  const editAwmOtherField = document.getElementById("editAwmOtherField");
  const editPuneSinceDate = document.getElementById("editPuneSinceDate");
  const editTuna = document.getElementById("editTuna");
  const editPassword = document.getElementById("editPassword");
  const editPmcfProgramRoleOtherToggle = document.getElementById("editPmcfProgramRoleOtherToggle");
  const editPmcfProgramRoleOtherField = document.getElementById("editPmcfProgramRoleOtherField");
  const editPmcfProgramRoleOther = document.getElementById("editPmcfProgramRoleOther");
  const sortFilter = document.getElementById("sortFilter");
  const importFeedback = document.getElementById("importFeedback");
  const bulkImportInput = document.getElementById("bulkImportInput");
  const importCsvBtn = document.getElementById("importCsvBtn");
  const exportCsvBtn = document.getElementById("exportCsvBtn");
  const downloadTemplateBtn = document.getElementById("downloadTemplateBtn");

  let members = [];
  let editingEmail = "";
  let currentPage = 1;

  const authHeaders = (json = false) => {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (json) headers["Content-Type"] = "application/json";
    return headers;
  };

  const formatDate = (value) => {
    if (!value) return "-";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "-";
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  };

  const getSortValue = () => sortFilter?.value || "";
  const canonicalizeTunaStatus = (value) => {
    const normalized = String(value || "Awm mek(Present)")
      .trim()
      .toLowerCase()
      .replace(/[^a-z]/g, "");

    if (normalized === "awmtawhloleftpune" || normalized === "awmtawhlo") {
      return "Awm tawh lo(Left Pune)";
    }

    return "Awm mek(Present)";
  };

  const normalizeTunaStatus = (value) => {
    const raw = String(value || "").trim();
    if (!raw) return "";

    const normalized = raw
      .toLowerCase()
      .replace(/[^a-z]/g, "");

    if (normalized === "awmtawhloleftpune" || normalized === "awmtawhlo") {
      return "awmtawhlo";
    }

    return "awmmek";
  };

  const updateStats = (sourceMembers = members) => {
    const total = sourceMembers.length;
    const present = sourceMembers.filter((m) => normalizeTunaStatus(m.tunaStatus) === "awmmek").length;
    const leftPune = sourceMembers.filter((m) => normalizeTunaStatus(m.tunaStatus) === "awmtawhlo").length;

    if (totalMembersEl) totalMembersEl.textContent = total;
    if (presentMembersEl) presentMembersEl.textContent = present;
    if (leftMembersEl) leftMembersEl.textContent = leftPune;
    if (lastUpdatedEl) {
      const now = new Date();
      lastUpdatedEl.textContent = now.toLocaleString([], {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });
    }
  };

  const syncAwmChhanFilterOptions = () => {
    if (!awmChhanFilter) return;

    const currentValue = awmChhanFilter.value;

    awmChhanFilter.innerHTML = '<option value="">Awm Chhan</option>';

    STANDARD_AWM_CHHAN_OPTIONS.forEach((value) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = value;
      awmChhanFilter.appendChild(option);
    });

    if (STANDARD_AWM_CHHAN_OPTIONS.includes(currentValue)) {
      awmChhanFilter.value = currentValue;
    }
  };

  const normalizeHeader = (value) =>
    String(value || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z]/g, "");

  const headerMap = {
    name: "name",
    fullname: "name",
    hmingpumfullname: "name",
    email: "email",
    emailaddress: "email",
    phone: "phone",
    phonenumber: "phone",
    mobilenumber: "phone",
    phonenumbermobile: "phone",
    puneaddress: "puneAddress",
    puneaddresscurrentaddress: "puneAddress",
    mizoramaddress: "mizoramAddress",
    permanentaddress: "mizoramAddress",
    reason: "reason",
    awmchhan: "reason",
    purpose: "reason",
    otherreason: "otherReason",
    puneaiawmchhan: "reason",
    puneailoawmchhanpurposeofcomingtopune: "reason",
    puneailoawmchhanpurposeofcomingtopunezirlaistudieshnaemploymentothers: "reason",
    tunastatus: "tunaStatus",
    dateofbirth: "dateOfBirth",
    dob: "dateOfBirth",
    birthdate: "dateOfBirth",
    piannidob: "dateOfBirth",
    parentname: "parentName",
    parentsname: "parentName",
    parentcontact: "parentContact",
    parentscontactnumber: "parentContact",
    nupahmingparentsname: "parentName",
    nupaphonenumberparentscontactnumber: "parentContact",
    emergencycontactname: "emergencyContactName",
    emergencycontacthmingname: "emergencyContactName",
    emergencycontactnumber: "emergencyContactNumber",
    emergencycontactphonenumber: "emergencyContactNumber",
    emergencyphone: "emergencyContactNumber",
    emergencycontactnamenumber: "emergencyContactNumber",
    emergencycontactnamenumbercombined: "emergencyCombined",
    emergencycontactnamenumbernamenumber: "emergencyCombined",
    punesincedate: "puneSinceDate",
    sincewhenhaveyoubeeninpune: "puneSinceDate",
    puneaiawmannasincewhenhaveyoubeeninpune: "puneSinceDate",
    puneaiawmannasincewhenhaveyoubeenpuneddmmyyyy: "puneSinceDate",
    pmcfprogramroles: "pmcfProgramRoles",
    pmcfroles: "pmcfProgramRoles",
    pmcfprogramroleother: "pmcfProgramRoleOther",
    skills: "pmcfProgramRoles",
    pmcfprogramaichanvochantheihturselectitemsyoucanperform: "pmcfProgramRoles",
    pmcfprogramaichanvochantheihtturselectitemsyoucanperform: "pmcfProgramRoles",
    pmcfprogramaichanvochantheihtrselectitemsyoucanperform: "pmcfProgramRoles",
    pmcfprogramaichanvochantheihtrselectitemsyoucanperformothers: "pmcfProgramRoles",
    password: "password",
    status: "status"
  };

  // Make `email` optional for CSV import; we'll auto-generate placeholders when missing
  const requiredFields = ["name", "phone", "puneAddress", "mizoramAddress"];
  const STANDARD_AWM_CHHAN_OPTIONS = ["Zirlai", "Hna", "Chhungkua"];
  const KNOWN_PMFC_PROGRAM_ROLES = new Set([
    "Ṭantu (Bible Reading & Prayer)",
    "Receptionist/Ushering",
    "Zai Hruai (Worship Lead)",
    "Zai (Singing)",
    "Hla Hril",
    "Guitarist",
    "Bassist",
    "Keyboardist",
    "Drummer",
    "Khuangpu"
  ]);

  const displayImportFeedback = (message, success = true) => {
    if (!importFeedback) return;
    importFeedback.textContent = message;
    importFeedback.style.color = success ? "#0f172a" : "#b91c1c";
  };

  const canonicalizeAwmChhan = (value) => {
    const raw = String(value || "").trim();
    const normalized = raw.toLowerCase();

    if (["zirlai", "zirlai (studies)"].includes(normalized)) return "Zirlai";
    if (["hna", "hna (employment)", "hnathawk", "hnathawk (employment)"].includes(normalized)) return "Hna";
    if (["chhungkua", "chhungkua (family)", "family"].includes(normalized)) return "Chhungkua";
    if (normalized === "others") return "Others";

    return raw;
  };

  const normalizeAwmChhan = (value) => canonicalizeAwmChhan(value).toLowerCase();

  const parseAwmChhanValues = (value) => {
    const raw = String(value || "").trim();
    if (!raw) return [];

    return raw
      .split(",")
      .map((part) => canonicalizeAwmChhan(part))
      .filter(Boolean);
  };

  const stringifyAwmChhanValues = (value) => {
    const parsedValues = parseAwmChhanValues(value);
    return parsedValues.join(", ");
  };

  const isStandardAwmChhan = (value) =>
    parseAwmChhanValues(value).some((item) => STANDARD_AWM_CHHAN_OPTIONS.includes(item));

  const hasOnlyStandardAwmChhan = (value) => {
    const parsedValues = parseAwmChhanValues(value);
    return parsedValues.length > 0
      && parsedValues.every((item) => STANDARD_AWM_CHHAN_OPTIONS.includes(item));
  };

  const hasMatchingAwmChhan = (value, expected) => {
    const canonicalExpected = canonicalizeAwmChhan(expected);
    return parseAwmChhanValues(value).includes(canonicalExpected);
  };

  const hasOtherAwmChhan = (value) => {
    const parsedValues = parseAwmChhanValues(value);
    return parsedValues.some((item) => item && !STANDARD_AWM_CHHAN_OPTIONS.includes(item));
  };

  const parseCsvRows = (text, delimiter = ",") => {
    const rows = [];
    let row = [];
    let current = "";
    let inQuotes = false;

    for (let index = 0; index < text.length; index += 1) {
      const char = text[index];
      const next = text[index + 1];

      if (char === '"') {
        if (inQuotes && next === '"') {
          current += '"';
          index += 1;
        } else {
          inQuotes = !inQuotes;
        }
        continue;
      }

      if (char === delimiter && !inQuotes) {
        row.push(current.trim());
        current = "";
        continue;
      }

      if ((char === "\n" || char === "\r") && !inQuotes) {
        if (char === "\r" && next === "\n") {
          index += 1;
        }
        row.push(current.trim());
        current = "";
        if (row.some((cell) => cell !== "")) {
          rows.push(row);
        }
        row = [];
        continue;
      }

      current += char;
    }

    if (current.length || row.length) {
      row.push(current.trim());
      if (row.some((cell) => cell !== "")) {
        rows.push(row);
      }
    }

    return rows;
  };

  const parseCsvText = (text) => {
    const sanitizedText = String(text || "").replace(/^\uFEFF/, "");
    const commaRows = parseCsvRows(sanitizedText, ",");
    if (!commaRows.length) return { error: "CSV is empty" };

    const delimiter = commaRows[0].length === 1 && String(commaRows[0][0] || "").includes(";") ? ";" : ",";
    const rows = delimiter === ";" ? parseCsvRows(sanitizedText, ";") : commaRows;
    const normalizedHeaders = rows.shift() || [];
    const headerCells = normalizedHeaders.map((cell) => {
      const key = normalizeHeader(cell);
      return headerMap[key] || null;
    });

    const hasAllRequired = requiredFields.every((field) => headerCells.includes(field));
    if (!hasAllRequired) {
      return { error: `CSV header must include: ${requiredFields.join(", ")}.` };
    }

    const payloads = rows.map((values) => {
      const record = {};
      headerCells.forEach((key, idx) => {
        if (!key) return; // skip unknown columns
        record[key] = String(values[idx] || "").trim();
      });
      return record;
    }).filter((record) => Object.values(record).some(Boolean));

    return { payloads };
  };

  const parseEmergencyContact = (value) => {
    const raw = String(value || "").trim();
    if (!raw) return {};

    const match = raw.match(/(\+?\d[\d\s()/.-]{5,}\d)/);
    if (!match) {
      return { emergencyContactName: undefined, emergencyContactNumber: raw };
    }

    const emergencyContactNumber = match[1].replace(/\s+/g, " ").trim();
    const emergencyContactName = raw
      .replace(match[1], " ")
      .replace(/[@()\-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim() || undefined;

    return { emergencyContactName, emergencyContactNumber };
  };

  const buildReasonFromRecord = (record) => {
    const reasonValue = String(record.reason || "").trim();
    const otherReasonValue = String(record.otherReason || "").trim();
    if (!reasonValue) return otherReasonValue;
    if (reasonValue.toLowerCase() === "others") return otherReasonValue || reasonValue;
    return stringifyAwmChhanValues(reasonValue) || canonicalizeAwmChhan(reasonValue);
  };

  const serializeAwmChhanForExport = (member) => {
    const reasonValue = String(member.awmChhan || "").trim();
    if (!reasonValue) {
      return { awmChhan: "", otherReason: "" };
    }

    if (hasOnlyStandardAwmChhan(reasonValue)) {
      return { awmChhan: stringifyAwmChhanValues(reasonValue), otherReason: "" };
    }

    return { awmChhan: "Others", otherReason: reasonValue };
  };

  const splitProgramRoles = (roles) => {
    const standardRoles = [];
    const otherRoles = [];

    roles.forEach((role) => {
      const trimmedRole = String(role || "").trim();
      if (!trimmedRole || trimmedRole.toLowerCase() === "others") return;
      if (KNOWN_PMFC_PROGRAM_ROLES.has(trimmedRole)) {
        standardRoles.push(trimmedRole);
      } else {
        otherRoles.push(trimmedRole);
      }
    });

    return {
      standardRoles: [...new Set(standardRoles)],
      otherRoles: [...new Set(otherRoles)]
    };
  };

  const buildProgramRolesFromRecord = (record) => {
    const rawRoles = String(record.pmcfProgramRoles || "")
      .split(/\||,/)
      .map((item) => item.trim())
      .filter(Boolean);
    const otherRole = String(record.pmcfProgramRoleOther || "").trim();

    if (otherRole) {
      rawRoles.push(otherRole);
    }

    const { standardRoles, otherRoles } = splitProgramRoles(rawRoles);

    return [...standardRoles, ...otherRoles];
  };

  const serializeProgramRolesForExport = (member) => {
    const allRoles = Array.isArray(member.pmcfProgramRoles)
      ? member.pmcfProgramRoles.map((role) => String(role || "").trim()).filter(Boolean)
      : [];
    const { standardRoles, otherRoles } = splitProgramRoles(allRoles);
    const exportRoles = otherRoles.length ? [...standardRoles, "Others"] : standardRoles;

    return {
      pmcfProgramRoles: exportRoles.join("|"),
      pmcfProgramRoleOther: otherRoles.join(" | ")
    };
  };

  const handleImportCsvFile = async (file) => {
    if (!file) {
      displayImportFeedback("Select a CSV file before importing.", false);
      return;
    }

    const fileName = String(file.name || "").toLowerCase();
    if (fileName.endsWith(".xlsx") || fileName.endsWith(".xls")) {
      displayImportFeedback("This file is an Excel workbook, not a CSV. Please open it in Excel or Google Sheets and export/download it as CSV before importing.", false);
      return;
    }

    if (!fileName.endsWith(".csv")) {
      displayImportFeedback("Unsupported file type. Please import a .csv file.", false);
      return;
    }

    try {
      const text = await file.text();
      const parsed = parseCsvText(text);
      if (parsed.error) {
        displayImportFeedback(parsed.error, false);
        return;
      }

      let success = 0;
      const failures = [];

      for (const [index, record] of parsed.payloads.entries()) {
        // If email is missing, generate a unique placeholder so the server (which requires email) accepts the record.
        const genEmail = (recIdx) => `imported-${Date.now()}-${recIdx}@pmcf.local`;
        const finalReason = buildReasonFromRecord(record);
        const payload = {
          name: record.name,
          email: record.email || genEmail(index),
          phone: record.phone,
          puneAddress: record.puneAddress,
          mizoramAddress: record.mizoramAddress,
          reason: finalReason,
          tunaStatus: canonicalizeTunaStatus(record.tunaStatus || "Awm mek(Present)"),
          // default password for imports if not provided
          password: record.password && record.password.trim() ? record.password : "pmcf@123",
          dateOfBirth: record.dateOfBirth || undefined,
          parentName: record.parentName || undefined,
          parentContact: record.parentContact || undefined,
          emergencyContactName: record.emergencyContactName || parseEmergencyContact(record.emergencyCombined).emergencyContactName,
          emergencyContactNumber: record.emergencyContactNumber || parseEmergencyContact(record.emergencyCombined).emergencyContactNumber,
          puneSinceDate: record.puneSinceDate || undefined,
          pmcfProgramRoles: buildProgramRolesFromRecord(record)
        };

        if (!payload.reason) {
          failures.push(`Row ${index + 2}: missing awmChhan/reason`);
          continue;
        }

        if (!payload.pmcfProgramRoles.length) {
          payload.pmcfProgramRoles = ["Not specified"];
        }

        try {
          const res = await fetch("/api/auth/register", {
            method: "POST",
            headers: authHeaders(true),
            body: JSON.stringify(payload)
          });
          const data = await res.json();
          if (!res.ok) {
            failures.push(`Row ${index + 2}: ${data.msg || "Failed to register"}`);
            continue;
          }

          success += 1;
        } catch (err) {
          failures.push(`Row ${index + 2}: Server error`);
        }
      }

      await fetchMembers();
      const summary = `${success} imported${failures.length ? `. Failed: ${failures.join("; ")}` : ""}`;
      displayImportFeedback(summary, failures.length === 0);
    } catch (err) {
      console.error(err);
      displayImportFeedback("Invalid CSV file.", false);
    }
  };

  const escapeCsvValue = (value) => {
    const text = String(value || "");
    if (text.includes(",") || text.includes('"') || text.includes("\n")) {
      return `"${text.replace(/"/g, '""')}"`;
    }
    return text;
  };

  const downloadTemplateCsv = () => {
    const columns = [
      "name",
      "phone",
      "dob",
      "parentName",
      "parentContact",
      "emergencyContactName",
      "emergencyContactNumber",
      "puneAddress",
      "mizoramAddress",
      "puneSinceDate",
      "awmChhan",
      "otherReason",
      "pmcfProgramRoles",
      "pmcfProgramRoleOther",
      "email",
      "password",
      "tunaStatus"
    ];

    const header = columns.join(",");
    const example = [
      "Jane Example",
      "9999999999",
      "2000-01-01",
      "Parent Example",
      "8888888888",
      "Emergency Example",
      "9777777777",
      "123 Pune St",
      "456 Mizoram Rd",
      "2022-06-01",
      "Zirlai",
      "",
      "Ṭantu (Bible Reading & Prayer)|Guitarist|Others",
      "Violinist",
      "jane@example.com",
      "pmcf@123",
      "Awm mek(Present)"
    ].map(escapeCsvValue).join(",");

    const csv = [header, example].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "pmcf-members-template.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    displayImportFeedback("Template downloaded.");
  };

  const handleExportCsv = () => {
    if (!members.length) {
      displayImportFeedback("No members available to export.", false);
      return;
    }

    const columns = [
      "name",
      "email",
      "phone",
      "dob",
      "parentName",
      "parentContact",
      "emergencyContactName",
      "emergencyContactNumber",
      "puneAddress",
      "mizoramAddress",
      "puneSinceDate",
      "awmChhan",
      "otherReason",
      "pmcfProgramRoles",
      "pmcfProgramRoleOther",
      "tunaStatus"
    ];
    const header = columns.join(",");
    const rows = members.map((member) =>
      columns
        .map((col) => {
          const exportedRoles = serializeProgramRolesForExport(member);
          const exportedReason = serializeAwmChhanForExport(member);
          if (col === "awmChhan") return escapeCsvValue(exportedReason.awmChhan);
          if (col === "otherReason") return escapeCsvValue(exportedReason.otherReason);
          if (col === "dob") return member.dateOfBirth ? new Date(member.dateOfBirth).toISOString().slice(0,10) : "";
          if (col === "puneSinceDate") return member.puneSinceDate ? new Date(member.puneSinceDate).toISOString().slice(0,10) : "";
          if (col === "pmcfProgramRoles") return escapeCsvValue(exportedRoles.pmcfProgramRoles);
          if (col === "pmcfProgramRoleOther") return escapeCsvValue(exportedRoles.pmcfProgramRoleOther);
          if (col === "tunaStatus") return escapeCsvValue(canonicalizeTunaStatus(member.tunaStatus || "Awm mek(Present)"));
          return escapeCsvValue(member[col]);
        })
        .join(",")
    );

    const csv = [header, ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "pmcf-members.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    displayImportFeedback("CSV exported successfully.");
  };

  const renderEmpty = (message) => {
    membersBody.innerHTML = `<tr><td colspan="13" style="text-align:center;color:#64748b;">${message}</td></tr>`;
    updateStats();
    if (tableNote) tableNote.textContent = message;
    if (paginationLabel) paginationLabel.textContent = "No entries";
    if (prevPageBtn) prevPageBtn.disabled = true;
    if (nextPageBtn) nextPageBtn.disabled = true;
    currentPage = 1;
  };

  const filteredMembers = () => {
    const term = (memberSearch?.value || "").trim().toLowerCase();
    const awmChhanVal = (awmChhanFilter?.value || "").trim().toLowerCase();
    const tunaStatusVal = normalizeTunaStatus(tunaStatusFilter?.value || "");

    const filtered = members.filter((m) => {
      const matchesTerm = !term
        || (m.name && m.name.toLowerCase().includes(term));

      const reasonValue = String(m.awmChhan || "").trim();
      const matchesAwmChhan = !awmChhanVal
        || (awmChhanVal === "others"
          ? hasOtherAwmChhan(reasonValue)
          : hasMatchingAwmChhan(reasonValue, awmChhanVal));
      const matchesTunaStatus = !tunaStatusVal
        || normalizeTunaStatus(m.tunaStatus) === tunaStatusVal;
      return matchesTerm && matchesAwmChhan && matchesTunaStatus;
    });

    const sortKey = getSortValue();
    if (sortKey === "nameAsc") {
      filtered.sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
    } else if (sortKey === "nameDesc") {
      filtered.sort((a, b) => String(b.name || "").localeCompare(String(a.name || "")));
    }

    return filtered;
  };

  // Debounce helper for search input
  const debounce = (fn, wait = 250) => {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), wait);
    };
  };

  // Make table columns draggable (reorderable)
  const makeColumnsDraggable = () => {
    const table = document.querySelector(".members-table");
    if (!table) return;
    const thead = table.querySelector("thead");
    const tbody = table.querySelector("tbody");
    const headers = Array.from(thead.querySelectorAll("th"));

    headers.forEach((th, idx) => {
      th.setAttribute("draggable", "true");
      th.dataset.colIndex = idx;

      th.addEventListener("dragstart", (e) => {
        e.dataTransfer.setData("text/plain", th.dataset.colIndex);
        th.classList.add("dragging");
      });
      th.addEventListener("dragend", () => th.classList.remove("dragging"));

      th.addEventListener("dragover", (e) => {
        e.preventDefault();
        th.classList.add("dragover");
      });
      th.addEventListener("dragleave", () => th.classList.remove("dragover"));

      th.addEventListener("drop", (e) => {
        e.preventDefault();
        th.classList.remove("dragover");
        const fromIndex = Number(e.dataTransfer.getData("text/plain"));
        const toIndex = Number(th.dataset.colIndex);
        if (Number.isNaN(fromIndex) || Number.isNaN(toIndex) || fromIndex === toIndex) return;
        // reorder header
        const headerRow = thead.querySelector("tr");
        const fromTh = headerRow.children[fromIndex];
        const toTh = headerRow.children[toIndex];
        if (!fromTh || !toTh) return;
        if (fromIndex < toIndex) headerRow.insertBefore(fromTh, toTh.nextSibling);
        else headerRow.insertBefore(fromTh, toTh);

        // reorder each row's cells
        Array.from(tbody.querySelectorAll("tr")).forEach((row) => {
          const fromCell = row.children[fromIndex];
          const toCell = row.children[toIndex];
          if (!fromCell || !toCell) return;
          if (fromIndex < toIndex) row.insertBefore(fromCell, toCell.nextSibling);
          else row.insertBefore(fromCell, toCell);
        });

        // refresh data-col-index attrs
        Array.from(headerRow.children).forEach((h, i) => (h.dataset.colIndex = i));
      });
    });
  };

  const updatePaginationControls = (total, startIndex, shownCount) => {
    if (!paginationLabel) return;
    if (total === 0) {
      paginationLabel.textContent = "No entries";
      if (prevPageBtn) prevPageBtn.disabled = true;
      if (nextPageBtn) nextPageBtn.disabled = true;
      return;
    }
    const totalPages = Math.max(1, Math.ceil(total / MAX_ROWS));
    const safeStart = Math.min(startIndex, total - 1);
    const safeCount = shownCount || 0;
    paginationLabel.textContent = `Page ${currentPage} of ${totalPages} · Showing ${safeStart + 1}-${safeStart + safeCount} of ${total}`;
    if (prevPageBtn) prevPageBtn.disabled = currentPage <= 1;
    if (nextPageBtn) nextPageBtn.disabled = currentPage >= totalPages;
  };

  const renderTable = () => {
    if (!membersBody) return;
    const list = filteredMembers();
    if (!list.length) {
      renderEmpty("No members match your filters yet.");
      return;
    }
    const totalPages = Math.max(1, Math.ceil(list.length / MAX_ROWS));
    currentPage = Math.min(currentPage, totalPages);
    currentPage = Math.max(currentPage, 1);
    const startIdx = (currentPage - 1) * MAX_ROWS;
    const limited = list.slice(startIdx, startIdx + MAX_ROWS);

    membersBody.innerHTML = "";


    limited.forEach((m, idx) => {
      const tr = document.createElement("tr");

      const idxCell = document.createElement("td");
      idxCell.textContent = idx + 1;
      tr.appendChild(idxCell);

      const nameCell = document.createElement("td");
      nameCell.textContent = m.name || "-";
      tr.appendChild(nameCell);

      const phoneCell = document.createElement("td");
      phoneCell.textContent = m.phone || "-";
      tr.appendChild(phoneCell);

      const dobCell = document.createElement("td");
      dobCell.textContent = m.dateOfBirth ? new Date(m.dateOfBirth).toLocaleDateString() : "-";
      tr.appendChild(dobCell);

      const parentNameCell = document.createElement("td");
      parentNameCell.textContent = m.parentName || "-";
      tr.appendChild(parentNameCell);

      const parentContactCell = document.createElement("td");
      parentContactCell.textContent = m.parentContact || "-";
      tr.appendChild(parentContactCell);

      const puneCell = document.createElement("td");
      puneCell.textContent = m.puneAddress || "-";
      tr.appendChild(puneCell);

      const mizoramCell = document.createElement("td");
      mizoramCell.textContent = m.mizoramAddress || "-";
      tr.appendChild(mizoramCell);

      const awmCell = document.createElement("td");
      awmCell.textContent = m.awmChhan || "-";
      tr.appendChild(awmCell);

      const rolesCell = document.createElement("td");
      rolesCell.textContent = Array.isArray(m.pmcfProgramRoles) && m.pmcfProgramRoles.length
        ? m.pmcfProgramRoles.join(", ")
        : "-";
      tr.appendChild(rolesCell);

      const tunaCell = document.createElement("td");
      tunaCell.textContent = canonicalizeTunaStatus(m.tunaStatus);
      tr.appendChild(tunaCell);

      // Only render action cell if user has permission
      if (canEditMembers) {
      const actionCell = document.createElement("td");
      actionCell.className = "action-cell";
      const editBtn = document.createElement("button");
      editBtn.className = "table-btn-edit";
      editBtn.textContent = "Edit";
      editBtn.addEventListener("click", () => openEditModal(m.email));
      const deleteBtn = document.createElement("button");
      deleteBtn.className = "table-btn-danger";
      deleteBtn.textContent = "Delete";
      deleteBtn.addEventListener("click", () => deleteMember(m.email));
      actionCell.appendChild(editBtn);
      actionCell.appendChild(deleteBtn);
      tr.appendChild(actionCell);
      }

      // add data-labels for responsive stacking
      const headers = ["#","Name","Phone","DOB","Parent Name","Parent Contact","Pune Address","Permanent Address","Awm Chhan","PMCF program-a i chanvo chan theih tur (Select items you can perform)","Tuna Status","Action"];
      Array.from(tr.children).forEach((cell, i) => {
        cell.setAttribute('data-label', headers[i] || '');
      });

      membersBody.appendChild(tr);
    });

    if (tableNote) {
      const endNum = startIdx + limited.length;
      tableNote.textContent = `Showing ${startIdx + 1}-${endNum} of ${list.length}`;
    }
    updatePaginationControls(list.length, startIdx, limited.length);
  };

  const fetchMembers = async () => {
    if (!membersBody) return;
    try {
      const res = await fetch("/api/member/all", {
        headers: authHeaders()
      });
      if (!res.ok) throw new Error("Failed to fetch members");
      const data = await res.json();
      members = Array.isArray(data)
        ? data.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        : [];
      syncAwmChhanFilterOptions();
      updateStats();
      renderTable();
    } catch (err) {
      console.error(err);
      renderEmpty("Unable to load members right now.");
    }
  };

  const awmValue = (selectEl, otherEl) => {
    if (!selectEl) return "";
    if (selectEl.value === "Others") {
      return otherEl?.value.trim() || "";
    }
    return selectEl.value;
  };

  const setEditProgramRoles = (roles) => {
    const normalizedRoles = Array.isArray(roles) ? roles : [];
    const { standardRoles, otherRoles } = splitProgramRoles(normalizedRoles);

    document.querySelectorAll('input[name="editPmcfProgramRoles"]').forEach((input) => {
      if (input.value === "__other__") {
        input.checked = otherRoles.length > 0;
      } else {
        input.checked = standardRoles.includes(input.value);
      }
    });

    if (editPmcfProgramRoleOther) {
      editPmcfProgramRoleOther.value = otherRoles.join(", ");
      editPmcfProgramRoleOther.classList.toggle("hidden", !otherRoles.length);
    }
    if (editPmcfProgramRoleOtherField) {
      editPmcfProgramRoleOtherField.classList.toggle("hidden", !otherRoles.length);
    }
  };

  const getEditProgramRoles = () => {
    const selectedRoles = Array.from(document.querySelectorAll('input[name="editPmcfProgramRoles"]:checked'))
      .map((input) => input.value)
      .filter((value) => value !== "__other__");

    if (editPmcfProgramRoleOtherToggle?.checked) {
      const otherRoles = String(editPmcfProgramRoleOther?.value || "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
      selectedRoles.push(...otherRoles);
    }

    return selectedRoles;
  };

  const openEditModal = (email) => {
    const current = members.find((m) => m.email === email);
    if (!current) {
      alert("Member not found");
      return;
    }

    editingEmail = email;
    editName.value = current.name || "";
    editPhone.value = current.phone || "";
    if (editDob) editDob.value = current.dateOfBirth ? new Date(current.dateOfBirth).toISOString().slice(0,10) : "";
    if (editParentName) editParentName.value = current.parentName || "";
    if (editParentContact) editParentContact.value = current.parentContact || "";
    if (editEmergencyContactName) editEmergencyContactName.value = current.emergencyContactName || "";
    if (editEmergencyContactNumber) editEmergencyContactNumber.value = current.emergencyContactNumber || "";
    editPune.value = current.puneAddress || "";
    editMizoram.value = current.mizoramAddress || "";
    if (editPuneSinceDate) editPuneSinceDate.value = current.puneSinceDate ? new Date(current.puneSinceDate).toISOString().slice(0,10) : "";
    editTuna.value = canonicalizeTunaStatus(current.tunaStatus);
    setEditProgramRoles(current.pmcfProgramRoles);
    const reason = String(current.awmChhan || "").trim();
    const parsedReasons = parseAwmChhanValues(reason);
    if (hasOnlyStandardAwmChhan(reason) && parsedReasons.length === 1) {
      editAwm.value = parsedReasons[0];
      editAwmOther.value = "";
      editAwmOther.classList.add("hidden");
      if (editAwmOtherField) editAwmOtherField.classList.add("hidden");
    } else {
      editAwm.value = "Others";
      editAwmOther.value = stringifyAwmChhanValues(reason) || reason;
      editAwmOther.classList.remove("hidden");
      if (editAwmOtherField) editAwmOtherField.classList.remove("hidden");
    }
    if (editPassword) editPassword.value = "";

    modal.classList.remove("hidden");
    modal.setAttribute("aria-hidden", "false");
  };

  const closeModal = () => {
    modal.classList.add("hidden");
    modal.setAttribute("aria-hidden", "true");
    editingEmail = "";
  };

  const saveEdit = async () => {
    if (!editingEmail) return;
    const newPassword = editPassword?.value?.trim();
    const trimmedName = editName.value.trim();
    const trimmedPhone = editPhone.value.trim();
    const trimmedPune = editPune.value.trim();
    const trimmedMizoram = editMizoram.value.trim();
    const finalAwmChhan = awmValue(editAwm, editAwmOther);
    const payload = {
      email: editingEmail,
      name: trimmedName,
      phone: trimmedPhone,
      puneAddress: trimmedPune,
      mizoramAddress: trimmedMizoram,
      dateOfBirth: editDob?.value || null,
      parentName: editParentName?.value?.trim() || null,
      parentContact: editParentContact?.value?.trim() || null,
      emergencyContactName: editEmergencyContactName?.value?.trim() || null,
      emergencyContactNumber: editEmergencyContactNumber?.value?.trim() || null,
      puneSinceDate: editPuneSinceDate?.value || null,
      awmChhan: finalAwmChhan,
      pmcfProgramRoles: getEditProgramRoles(),
      tunaStatus: editTuna.value
    };

    if (!payload.name || !payload.phone || !payload.puneAddress || !payload.mizoramAddress || !payload.awmChhan || !payload.tunaStatus) {
      alert("Fill all fields before saving changes.");
      return;
    }

    try {
      const res = await fetch("/api/member/profile", {
        method: "PUT",
        headers: authHeaders(true),
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) {
        alert(data.msg || "Update failed");
        return;
      }

      if (newPassword) {
        const resPwd = await fetch("/api/member/reset-password", {
          method: "PUT",
          headers: authHeaders(true),
          body: JSON.stringify({ email: editingEmail, password: newPassword })
        });
        const dataPwd = await resPwd.json();
        if (!resPwd.ok) {
          alert(dataPwd.msg || "Password reset failed");
          return;
        }
      }

      closeModal();
      fetchMembers();
    } catch (err) {
      console.error(err);
      alert("Server error while updating member");
    }
  };

  const deleteMember = async (email) => {
    if (!confirm("Delete this member permanently?")) return;
    try {
      const res = await fetch(`/api/member/delete?email=${encodeURIComponent(email)}`, {
        method: "DELETE",
        headers: authHeaders()
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.msg || "Could not delete member");
        return;
      }
      fetchMembers();
    } catch (err) {
      console.error(err);
      alert("Server error while deleting member");
    }
  };

  if (editAwm && editAwmOther) {
    editAwm.addEventListener("change", () => {
      if (editAwm.value === "Others") {
        editAwmOther.classList.remove("hidden");
        if (editAwmOtherField) editAwmOtherField.classList.remove("hidden");
      } else {
        editAwmOther.classList.add("hidden");
        if (editAwmOtherField) editAwmOtherField.classList.add("hidden");
      }
    });
  }

  if (editPmcfProgramRoleOtherToggle && editPmcfProgramRoleOther) {
    editPmcfProgramRoleOtherToggle.addEventListener("change", () => {
      const showOther = editPmcfProgramRoleOtherToggle.checked;
      editPmcfProgramRoleOther.classList.toggle("hidden", !showOther);
      if (editPmcfProgramRoleOtherField) editPmcfProgramRoleOtherField.classList.toggle("hidden", !showOther);
      if (!showOther) editPmcfProgramRoleOther.value = "";
    });
  }

  if (memberSearch) memberSearch.addEventListener("input", () => {
    currentPage = 1;
    debouncedRender();
  });
  if (awmChhanFilter) awmChhanFilter.addEventListener("change", () => {
    currentPage = 1;
    renderTable();
  });
  if (tunaStatusFilter) tunaStatusFilter.addEventListener("change", () => {
    currentPage = 1;
    renderTable();
  });
  if (sortFilter) sortFilter.addEventListener("change", () => {
    currentPage = 1;
    renderTable();
  });

  // Wire import button to the hidden file input
  if (importCsvBtn && bulkImportInput) {
    importCsvBtn.addEventListener("click", () => bulkImportInput.click());
  }
  if (downloadTemplateBtn) downloadTemplateBtn.addEventListener('click', downloadTemplateCsv);
  if (bulkImportInput) {
    bulkImportInput.addEventListener("change", () => {
      const file = bulkImportInput.files?.[0];
      handleImportCsvFile(file);
      bulkImportInput.value = "";
    });
  }
  if (exportCsvBtn) exportCsvBtn.addEventListener("click", handleExportCsv);
  if (prevPageBtn) {
    prevPageBtn.addEventListener("click", () => {
      if (currentPage > 1) {
        currentPage -= 1;
        renderTable();
      }
    });
  }
  if (nextPageBtn) {
    nextPageBtn.addEventListener("click", () => {
      currentPage += 1;
      renderTable();
    });
  }
  if (modalCloseBtn) modalCloseBtn.addEventListener("click", closeModal);
  if (modalCancelBtn) modalCancelBtn.addEventListener("click", closeModal);
  if (saveEditBtn) saveEditBtn.addEventListener("click", saveEdit);

  // Debounced render helper
  const debouncedRender = debounce(renderTable, 200);

  const removeActionColumnIfForbidden = () => {
    if (canEditMembers) return;
    document.querySelectorAll('th[data-permission="Members"]').forEach((th) => th.remove());
  };

  // initial fetch and enable draggable columns after render
  const boot = async () => {
    removeActionColumnIfForbidden();
    await fetchMembers();
    makeColumnsDraggable();
  };

  boot();
});
