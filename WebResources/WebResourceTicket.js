// Local mapping for ticket statuses
const TicketStatusMap = {
  New: 868620003,
  "Assigned To Developer": 868620007,
  Resolved: 868620002,
  Closed: 868620005,
  "Assigned To Functional": 868620006,
  "In Progress": 868620001,
  "Admin Reviewing": 868620008,
  "Functional Testing": 868620011,
  "On Hold": 868620004,
  "In Diagnosis": 868620009,
};

const BPFStageMap = {
  Diagnosis: "assignFunctional",
  Resolution: "assignDeveloper",
  "Functional Testing": "markStatusDevCompleted",
  "Waiting For Customer": "markStatusResolved",
  Closed: "markStatusClosed",
};

// Reusable Function to set ticket status
function setTicketStatus(formContext, statusKey) {
  const statusValue = TicketStatusMap[statusKey];

  if (statusValue !== undefined) {
    formContext.getAttribute("mzk_ticketstatus").setValue(statusValue);
    formContext.getAttribute("mzk_ticketstatus").setSubmitMode("always");

    // Automatic Form Save
    formContext.data.save().then(
      function success(result) {
        Xrm.Navigation.openAlertDialog({
          title: "Save Successful",
          text: "The form has been saved successfully.",
        });

        setTimeout(function () {
          formContext.data.refresh(true);
        }, 3000);
      },
      function error(error) {
        console.log("Error saving form: ", error.message);
        Xrm.Navigation.openAlertDialog({
          title: "Save Error",
          text: error.message,
        });
      }
    );
  } else {
    console.error("Invalid status key: " + statusKey);
  }
}

// Function to handle Assign Developer Button click
function assignDeveloper(primaryControl, executionContext) {
  var formContext = primaryControl;
  var developerAttr = formContext.getAttribute("mzk_developeragent");

  // Check if developer is assigned
  if (
    developerAttr &&
    developerAttr.getValue() &&
    developerAttr.getValue().length > 0
  ) {
    var userRef = developerAttr.getValue()[0];
    var userName = userRef.name;

    // Show success alert
    Xrm.Navigation.openAlertDialog({
      title: `Assigned Developer`,
      text: `Assigned to: ${userName}`,
    });

    // Set status to "Assigned To Developer"
    setTicketStatus(formContext, "Assigned To Developer");
  } else {
    // Prevent form save and show warning
    if (executionContext) {
      executionContext.getEventArgs().preventDefault();
    }

    Xrm.Navigation.openAlertDialog({
      title: "Developer Agent Not Assigned",
      text: "Please select an agent in Developer Agent field before saving.",
    });
  }
}

// Function to handle Assign Functional Button click
function assignFunctional(primaryControl, executionContext) {
  var formContext = primaryControl;
  var functionalAttr = formContext.getAttribute("mzk_assignedagent");

  // Check if functional is assigned
  if (
    functionalAttr &&
    functionalAttr.getValue() &&
    functionalAttr.getValue().length > 0
  ) {
    var userRef = functionalAttr.getValue()[0];
    var userName = userRef.name;

    // Show success alert
    Xrm.Navigation.openAlertDialog({
      title: `Assigned Functional`,
      text: `Assigned to: ${userName}`,
    });

    // Set status to "Assigned To Functional"
    setTicketStatus(formContext, "Assigned To Functional");
  } else {
    // Prevent form save and show warning
    if (executionContext) {
      executionContext.getEventArgs().preventDefault();
    }

    Xrm.Navigation.openAlertDialog({
      title: "Functional Agent Not Assigned",
      text: "Please select an agent in Functional Agent field before saving.",
    });
  }
}

// Function to mark ticket as Completed from Developer Agent Side
function markStatusDevCompleted(primaryControl) {
  var formContext = primaryControl;

  var internalNotesAttr = formContext.getAttribute("mzk_internalnotes");
  var internalNotesValue = internalNotesAttr
    ? internalNotesAttr.getValue()
    : null;

  // Check if internal notes are missing
  if (!internalNotesValue || internalNotesValue.trim() === "") {
    Xrm.Navigation.openAlertDialog({
      title: "Missing Internal Notes",
      text: "Please enter internal notes before forwarding it to Functional Testing.",
    });
    return; // prevent saving
  }

  // Set ticket status to "Functional Testing" as it is completed from Developer Agent side
  setTicketStatus(formContext, "Functional Testing");
}

// Function to mark ticket as Completed from Developer Agent Side
function markStatusInDiagnosis(primaryControl) {
  var formContext = primaryControl;

  setTicketStatus(formContext, "In Diagnosis");
}

// Function to mark ticket as Closed
function markStatusClosed(primaryControl) {
  var formContext = primaryControl;

  setTicketStatus(formContext, "Closed");
}

function markStatusResolved(primaryControl) {
  var formContext = primaryControl;

  var internalNotesAttr = formContext.getAttribute("mzk_internalnotes");
  var internalNotesValue = internalNotesAttr
    ? internalNotesAttr.getValue()
    : null;

  if (!internalNotesValue || internalNotesValue.trim() === "") {
    Xrm.Navigation.openAlertDialog({
      title: "Missing Internal Notes",
      text: "Please enter internal notes before marking the ticket as Resolved.",
    });
    return;
  }

  setTicketStatus(formContext, "Resolved");
}

function openRelatedFAQForm() {
  var entityOptions = {
    entityName: "mzk_faq",
    useQuickCreateForm: true,
    formId: "769077e1-f770-f011-b4cc-6045bd05d51c",
  };

  var formParameters = {};

  Xrm.Navigation.openForm(entityOptions, formParameters).then(
    function (lookup) {
      console.log("Success");
    },
    function (error) {
      console.log("Error");
    }
  );
}

// Function to handle form load events
function form_load(executionContext) {
  var formContext = executionContext.getFormContext();

  setTimeout(function () {
    var process = formContext.data.process;
    if (process) {
      process.addOnPreStageChange(handleStageMovement);
    } else {
      console.warn("BPF process object not available.");
    }
  }, 2000);
}

// Function to handle Stage Movement Restrictions
function handleStageMovement(executionContext) {
  var bpfArguments = executionContext.getEventArgs();
  var direction = bpfArguments.getDirection();
  var alertOptions = { height: 200, width: 300 };

  if (direction === "Previous") {
    bpfArguments.preventDefault();
    var alertStrings = {
      confirmButtonLabel: "OK",
      text: "You cannot move to the previous stage.",
      title: "Stage Movement Restricted",
    };
    Xrm.Navigation.openAlertDialog(alertStrings, alertOptions);
  } else if (direction === "Next") {
    bpfArguments.preventDefault();

    var currentStage = bpfArguments.getStage();
    if (currentStage) {
      var currentStageName = currentStage.getName();
      var functionName = BPFStageMap[currentStageName];

      if (functionName && typeof window[functionName] === "function") {
        // Calling the mapped function
        var formContext = executionContext.getFormContext();
        window[functionName](formContext);
      } else {
        // No function found for this stage
        Xrm.Navigation.openAlertDialog(
          {
            title: "Stage Movement Blocked",
            text: `No handler defined for the stage "${currentStageName}". Please contact admin.`,
            confirmButtonLabel: "OK",
          },
          alertOptions
        );
      }
    } else {
      console.warn("Current stage not found in BPF context.");
    }
  }
}

//Lookup Field Filter
function filterDevelopersByCustomUserRole(executionContext) {
  var formContext = executionContext.getFormContext();

  var userLookupControl = formContext.getControl("mzk_developeragent");

  userLookupControl.addPreSearch(function () {
    var fetchFilter = `
            <filter type="and">
                <condition attribute="mzk_userrole" operator="eq" value="868620002" />
            </filter>
        `;
    userLookupControl.addCustomFilter(fetchFilter);
  });
}
