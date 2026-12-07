(function () {
  "use strict";

  var form = document.getElementById("scanForm");
  var location = document.getElementById("ddlLocation");
  var barcode = document.getElementById("txtBarcode");
  var clearButton = document.getElementById("clearBarcodeButton");
  var multiScan = document.getElementById("multiScan");
  var saveButton = document.getElementById("saveButton");
  var feedback = document.getElementById("scanFeedback");
  var status = document.getElementById("scannerStatus");
  var statusText = document.getElementById("scannerStatusText");
  var pendingList = document.getElementById("pendingBarcodes");
  var confirmation = document.getElementById("confirmUpdateDialog");
  var confirmButton = document.getElementById("confirmUpdateButton");
  var resultDialog = document.getElementById("updateResultDialog");
  var pending = [];
  var updatesToConfirm = null;
  var saving = false;
  var noLocations = location.options.length === 1;
  var scanTimer;
  var resultTimer;
  var scanDelay = 350;

  function setFeedback(message, tone) {
    feedback.textContent = message;
    feedback.setAttribute("data-tone", tone || "");
  }

  function updateScannerStatus() {
    var hasBarcode = barcode.value.trim().length > 0;
    var text = "Waiting for barcode";
    if (saving) text = "Updating...";
    else if (noLocations) text = "No locations available";
    else if (!location.value) text = "Select a location";
    else if (hasBarcode)
      text = multiScan.checked ? "Adding barcode..." : "Ready to confirm";
    status.setAttribute(
      "data-state",
      saving
        ? "busy"
        : !noLocations && location.value && hasBarcode
          ? "ready"
          : "idle",
    );
    if (statusText.textContent !== text) statusText.textContent = text;
    clearButton.hidden = barcode.value.length === 0;
    clearButton.disabled = saving || noLocations;
  }

  function showResult(title, message, tone) {
    var success = tone === "success";
    clearTimeout(resultTimer);
    setFeedback(message, tone);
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
          setFeedback("Barcode removed from the pending list.");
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
    multiScan.disabled = confirmButton.disabled = saving;
    saveButton.disabled = saving || noLocations || pending.length === 0;
    saveButton.textContent = saving ? "Updating..." : "Update locations";
    updateScannerStatus();
  }

  function updateMode() {
    clearTimeout(scanTimer);
    var multi = multiScan.checked;
    document.getElementById("pendingPanel").hidden = !multi;
    document.getElementById("scanHeading").textContent = multi
      ? "Scan materials"
      : "Scan a material";
    document.getElementById("pageInstructions").textContent = multi
      ? "Select a location and scan barcodes to add them automatically. Click Update locations when the batch is ready."
      : "Select a location and scan a barcode. Confirm the update when prompted.";
    renderPending();
    if (noLocations) {
      setFeedback(
        "No locations are available. Contact your administrator to add a location.",
        "error",
      );
      return;
    }
    setFeedback(
      multi
        ? "Scanned barcodes are added automatically. Review the list before updating."
        : pending.length
          ? "Single-scan mode. Your pending barcodes are kept for when you enable Multi-scan again."
          : "Scan a barcode to open the update confirmation. For manual entry, press Enter when ready.",
    );
    barcode.focus();
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    processBarcode();
  });

  function processBarcode() {
    clearTimeout(scanTimer);
    if (saving || noLocations || confirmation.open || resultDialog.open)
      return false;
    if (!location.value) {
      location.setAttribute("aria-invalid", "true");
      setFeedback("Select a location before scanning a barcode.", "error");
      location.focus();
      return false;
    }
    var value = barcode.value.trim();
    if (!value) {
      barcode.setAttribute("aria-invalid", "true");
      setFeedback("Scan or enter a barcode first.", "error");
      barcode.focus();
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
      setFeedback("This barcode is already in the pending list.", "error");
      barcode.select();
      return false;
    }
    pending.push(update);
    barcode.value = "";
    barcode.removeAttribute("aria-invalid");
    renderPending();
    setFeedback(
      "Barcode added to the pending list. Scan another material or click Update locations.",
    );
    barcode.focus();
    return true;
  }

  barcode.addEventListener("input", function (event) {
    clearTimeout(scanTimer);
    barcode.removeAttribute("aria-invalid");
    updateScannerStatus();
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
    updateScannerStatus();
    setFeedback("Barcode cleared. Scan or enter another barcode.");
    barcode.focus();
  });

  location.addEventListener("change", function () {
    clearTimeout(scanTimer);
    location.removeAttribute("aria-invalid");
    renderPending();
    setFeedback(
      multiScan.checked
        ? "New barcodes will use the selected location. Existing pending locations stay as shown."
        : "Scan a barcode to open the update confirmation.",
    );
    if (location.value) {
      barcode.focus();
      if (barcode.value.trim()) processBarcode();
    }
  });

  function requestUpdate(updates) {
    clearTimeout(scanTimer);
    if (saving || noLocations || confirmation.open || resultDialog.open) return;
    if (!updates.length) {
      setFeedback(
        "Scan a barcode to add it to the pending list first.",
        "error",
      );
      barcode.focus();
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
    setFeedback("Updating material locations. Please wait.");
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
    barcode.focus();
    barcode.select();
  });

  multiScan.addEventListener("change", updateMode);
  multiScan.checked = false;
  updateMode();
})();
