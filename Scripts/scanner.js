(function () {
  "use strict";

  var form = document.getElementById("scanForm");
  var location = document.getElementById("ddlLocation");
  var barcode = document.getElementById("txtBarcode");
  var clearButton = document.getElementById("clearBarcodeButton");
  var multiScan = document.getElementById("multiScan");
  var saveButton = document.getElementById("saveButton");
  var removeAllButton = document.getElementById("removeAllButton");
  var removeAllDialog = document.getElementById("removeAllDialog");
  var confirmRemoveAllButton = document.getElementById("confirmRemoveAllButton");
  var pendingList = document.getElementById("pendingBarcodes");
  var confirmation = document.getElementById("confirmUpdateDialog");
  var confirmButton = document.getElementById("confirmUpdateButton");
  var resultDialog = document.getElementById("updateResultDialog");
  var contactInfoButton = document.getElementById("contactInfoButton");
  var contactInfoDialog = document.getElementById("contactInfoDialog");
  var pending = [];
  var updatesToConfirm = null;
  var saving = false;
  var noLocations = location.options.length === 1;
  var scanTimer;
  var resultTimer;
  var scanDelay = 350;
  var resultFocus = barcode;

  function updateClearButton() {
    clearButton.hidden = barcode.value.length === 0;
    clearButton.disabled = saving || noLocations;
  }

  function showResult(title, message, tone, focusTarget) {
    var success = tone === "success";
    clearTimeout(resultTimer);
    resultFocus = focusTarget || barcode;
    document.getElementById("updateResultHeading").textContent = title;
    document.getElementById("updateResultMessage").textContent = message;
    document.getElementById("updateResultActions").hidden = success;
    document.getElementById("updateResultTimer").hidden = !success;
    resultDialog.setAttribute("data-tone", tone);
    resultDialog.showModal();
    if (success) {
      resultTimer = setTimeout(function () {
        resultDialog.close();
      }, 1500);
    }
  }

  function renderPending() {
    document.getElementById("pendingEmpty").hidden = pending.length > 0;
    document.getElementById("pendingCount").textContent = pending.length;
    $(pendingList).empty();
    pending.forEach(function (item, index) {
      var remove = $("<button>", {
        type: "button",
        class: "remove-button",
        "aria-label": "Remove barcode " + item.Barcode,
        text: "Remove",
      })
        .prop("disabled", saving)
        .on("click", function () {
          if (saving) return;
          pending.splice(index, 1);
          renderPending();
          barcode.focus();
        });
      $("<tr>")
        .append(
          $("<td>", { class: "barcode-value", text: item.Barcode }),
          $("<td>", { text: item.Location }),
          $("<td>", { class: "remove-cell" }).append(remove),
        )
        .appendTo(pendingList);
    });
    barcode.disabled = noLocations;
    barcode.readOnly = saving;
    location.disabled = saving || noLocations;
    multiScan.disabled = confirmButton.disabled = contactInfoButton.disabled = saving;
    saveButton.disabled = saving || noLocations || pending.length === 0;
    removeAllButton.disabled = saving || pending.length === 0;
    saveButton.textContent = saving ? "Updating..." : "Update locations";
    updateClearButton();
  }

  function updateMode() {
    clearTimeout(scanTimer);
    var multi = multiScan.checked;
    document.getElementById("pendingPanel").hidden = !multi;
    document.getElementById("scanHeading").textContent = multi
      ? "Scan materials"
      : "Scan a material";
    renderPending();
    if (noLocations) return;
    barcode.focus();
  }

  contactInfoButton.addEventListener("click", function () {
    // Pause a pending automatic scan while the contact dialog is open.
    clearTimeout(scanTimer);
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    processBarcode();
  });

  function processBarcode() {
    clearTimeout(scanTimer);
    if (saving || noLocations || confirmation.open || resultDialog.open || removeAllDialog.open || contactInfoDialog.open)
      return false;
    if (!location.value) {
      location.setAttribute("aria-invalid", "true");
      showResult("Location required", "Select a location before scanning a barcode.", "error", location);
      return false;
    }
    var value = barcode.value.trim();
    if (!value) {
      barcode.setAttribute("aria-invalid", "true");
      showResult("Barcode required", "Scan or enter a barcode first.", "error");
      return false;
    }
    var update = { Barcode: value, Location: location.value };
    if (!multiScan.checked) {
      requestUpdate([update]);
      return true;
    }
    if (
      pending.some(function (item) {
        return item.Barcode === value;
      })
    ) {
      showResult("Duplicate barcode", "This barcode is already in the pending list.", "error");
      return false;
    }
    pending.push(update);
    barcode.value = "";
    barcode.removeAttribute("aria-invalid");
    renderPending();
    barcode.focus();
    return true;
  }

  barcode.addEventListener("input", function (event) {
    clearTimeout(scanTimer);
    barcode.removeAttribute("aria-invalid");
    updateClearButton();
    // Scanners without an Enter suffix finish after a short pause in input.
    if (barcode.value.trim() && !event.isComposing) {
      scanTimer = setTimeout(processBarcode, scanDelay);
    }
  });

  barcode.addEventListener("keydown", function (event) {
    if (event.key === "Enter" && !event.isComposing) {
      event.preventDefault();
      processBarcode();
    }
  });

  clearButton.addEventListener("click", function () {
    if (saving || noLocations) return;
    clearTimeout(scanTimer);
    barcode.value = "";
    barcode.removeAttribute("aria-invalid");
    updateClearButton();
    barcode.focus();
  });

  location.addEventListener("change", function () {
    clearTimeout(scanTimer);
    location.removeAttribute("aria-invalid");
    renderPending();
    if (location.value) {
      barcode.focus();
      if (barcode.value.trim()) processBarcode();
    }
  });

  function requestUpdate(updates) {
    clearTimeout(scanTimer);
    if (saving || noLocations || confirmation.open || resultDialog.open || removeAllDialog.open || contactInfoDialog.open) return;
    if (!updates.length) {
      showResult("No pending barcodes", "Scan a barcode to add it to the pending list first.", "error");
      return;
    }
    updatesToConfirm = updates;
    document.getElementById("confirmUpdateMessage").textContent =
      multiScan.checked
        ? "Update locations for " +
          updates.length +
          " material(s)? Each material will use the location shown in the pending panel."
        : "Move material " +
          updates[0].Barcode +
          " to " +
          updates[0].Location +
          "?";
    confirmButton.textContent = multiScan.checked
      ? "Update locations"
      : "Update location";
    confirmation.showModal();
  }

  function save(updates, multi) {
    saving = true;
    renderPending();
    $.ajax({
      url: form.getAttribute("data-save-url"),
      type: "POST",
      contentType: "application/json; charset=utf-8",
      dataType: "json",
      data: JSON.stringify({ updates: updates }),
      success: function (response) {
        if (!response || response.success !== true) {
          showResult(
            "Update failed",
            ((response && response.message) ||
              "The update could not be completed.") +
              (multi ? " Your pending list has been kept." : ""),
            "error",
          );
          return;
        }
        if (multi) pending = [];
        else barcode.value = "";
        showResult(
          "Update successful",
          updates.length === 1
            ? "Material location updated."
            : updates.length + " material locations updated.",
          "success",
        );
      },
      error: function () {
        showResult(
          "Update not confirmed",
          (multi
            ? "Your pending list has been kept. "
            : "Your barcode has been kept. ") +
            "Check the material locations before trying again.",
          "error",
        );
      },
      complete: function () {
        saving = false;
        renderPending();
        if (!resultDialog.open) barcode.focus();
      },
    });
  }

  removeAllButton.addEventListener("click", function () {
    if (saving || !multiScan.checked || !pending.length || confirmation.open || resultDialog.open || removeAllDialog.open || contactInfoDialog.open) return;
    clearTimeout(scanTimer);
    removeAllDialog.showModal();
  });

  confirmRemoveAllButton.addEventListener("click", function () {
    if (saving) return;
    clearTimeout(scanTimer);
    pending = [];
    barcode.value = "";
    barcode.removeAttribute("aria-invalid");
    renderPending();
    removeAllDialog.close();
  });

  removeAllDialog.addEventListener("close", function () {
    if (!noLocations) {
      barcode.focus();
      barcode.select();
    }
  });

  saveButton.addEventListener("click", function () {
    if (barcode.value.trim() && !processBarcode()) return;
    requestUpdate(pending.slice());
  });

  confirmButton.addEventListener("click", function () {
    if (saving || !updatesToConfirm) return;
    var updates = updatesToConfirm;
    updatesToConfirm = null;
    confirmation.close();
    save(updates, multiScan.checked);
  });

  confirmation.addEventListener("close", function () {
    updatesToConfirm = null;
    if (!saving) {
      barcode.focus();
      barcode.select();
    }
  });

  resultDialog.addEventListener("close", function () {
    clearTimeout(resultTimer);
    if (!resultFocus.disabled) {
      resultFocus.focus();
      if (resultFocus === barcode) barcode.select();
    } else if (!multiScan.disabled) {
      multiScan.focus();
    }
    resultFocus = barcode;
  });

  multiScan.addEventListener("change", updateMode);
  multiScan.checked = false;
  updateMode();
  if (noLocations) {
    showResult("No locations available", "Contact your administrator to add a location.", "error", location);
  }
})();
