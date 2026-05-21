/*
  Bloomwell 'Therapie-Page' Core Logic
  Interactivity & State Management
*/

document.addEventListener('DOMContentLoaded', () => {
  // App Global State
  const state = {
    medication: {
      dailyTarget: 0.3,
      currentIntake: 0.1, // starts with morning dose (0.1g) already taken
      nextDoseAmount: 0.2,
      dosesTakenToday: 1, // 1 of 2 doses taken
      isCompleted: false
    },
    wellbeingHistory: [
      { day: 'Mo', wellbeing: 6, pain: 7 },
      { day: 'Di', wellbeing: 7, pain: 6 },
      { day: 'Mi', wellbeing: 7, pain: 5 },
      { day: 'Do', wellbeing: 8, pain: 4 },
      { day: 'Fr', wellbeing: 7, pain: 4 },
      { day: 'Sa', wellbeing: 8, pain: 3 },
      { day: 'So', wellbeing: 8, pain: 3 } // Today's starting value
    ],
    appointments: [
      {
        id: 'app-default',
        type: 'Telemedizin Folgetermin',
        date: 'Donnerstag, 28. Mai 2026',
        time: '15:30 Uhr',
        doctor: 'Dr. med. Anja Weber (Teleärztin)',
        price: 'Inklusive (Therapie-Begleitung)',
        status: 'Bestätigt'
      }
    ],
    bookingWizard: {
      step: 1,
      selectedService: null,
      selectedDoctor: null,
      selectedDate: null,
      selectedTime: null
    }
  };

  // UI Element Selectors
  const screens = document.querySelectorAll('.app-screen');
  const navItems = document.querySelectorAll('.nav-item');
  const statusBarTime = document.getElementById('status-bar-time');
  const toastEl = document.getElementById('app-toast');
  const toastText = document.getElementById('toast-text');

  /* ---------------------------------------------------- */
  /* 1. Tab Navigation & Deep Links                       */
  /* ---------------------------------------------------- */
  function switchTab(targetTabId) {
    // Hide all screens
    screens.forEach(screen => {
      screen.classList.remove('active');
    });

    // Show target screen
    const targetScreen = document.getElementById(targetTabId);
    if (targetScreen) {
      targetScreen.classList.add('active');
      // Scroll to top of screen
      document.querySelector('.screen-container').scrollTop = 0;
    }

    // Update bottom nav highlights
    navItems.forEach(item => {
      const tabId = item.getAttribute('data-tab');
      // If target is a sub-screen of Medikamente, keep Medikamente active in navbar
      const isSubScreen = ['screen-intake-tracker', 'screen-wellbeing-diary', 'screen-appointments-hub'].includes(targetTabId);
      const highlightTabId = isSubScreen ? 'screen-medikamente' : targetTabId;
      
      if (tabId === highlightTabId) {
        item.classList.add('active');
      } else {
        item.classList.remove('active');
      }
    });

    // Custom headers or interactions based on tab
    if (targetTabId === 'screen-wellbeing-diary') {
      // Redraw chart to ensure perfect width calculation
      drawProgressChart();
    }
  }

  // Bind navigation items
  navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const targetTab = item.getAttribute('data-tab');
      switchTab(targetTab);
    });
  });

  // Deep Link: Home "Medikamente öffnen" Button
  const openMedikamenteTeaserBtn = document.getElementById('btn-open-medikamente');
  if (openMedikamenteTeaserBtn) {
    openMedikamenteTeaserBtn.addEventListener('click', () => {
      switchTab('screen-medikamente');
    });
  }

  // Deep Link: Home Shop Deals Button
  const discoverDealsBtn = document.getElementById('btn-discover-deals');
  if (discoverDealsBtn) {
    discoverDealsBtn.addEventListener('click', () => {
      switchTab('screen-livebestand');
    });
  }

  // Sub-navigation triggers within Medikamente Hub
  const recipeCardTrigger = document.getElementById('recipe-card-trigger');
  if (recipeCardTrigger) {
    recipeCardTrigger.addEventListener('click', () => {
      switchTab('screen-intake-tracker');
    });
  }

  const menuDiaryTrigger = document.getElementById('menu-diary-trigger');
  if (menuDiaryTrigger) {
    menuDiaryTrigger.addEventListener('click', () => {
      switchTab('screen-wellbeing-diary');
    });
  }

  const menuAppointmentsTrigger = document.getElementById('menu-appointments-trigger');
  if (menuAppointmentsTrigger) {
    menuAppointmentsTrigger.addEventListener('click', () => {
      switchTab('screen-appointments-hub');
    });
  }

  // Back buttons from sub-screens to Medikamente Hub
  const backFromIntake = document.getElementById('btn-back-to-medikamente-from-intake');
  if (backFromIntake) {
    backFromIntake.addEventListener('click', () => {
      switchTab('screen-medikamente');
    });
  }

  const backFromDiary = document.getElementById('btn-back-to-medikamente-from-diary');
  if (backFromDiary) {
    backFromDiary.addEventListener('click', () => {
      switchTab('screen-medikamente');
    });
  }

  const backFromAppointments = document.getElementById('btn-back-to-medikamente-from-appointments');
  if (backFromAppointments) {
    backFromAppointments.addEventListener('click', () => {
      switchTab('screen-medikamente');
    });
  }

  /* ---------------------------------------------------- */
  /* 2. System Status Bar Clock                           */
  /* ---------------------------------------------------- */
  function updateStatusBarClock() {
    const now = new Date();
    let hours = now.getHours();
    let minutes = now.getMinutes();
    
    // Format to HH:MM
    hours = hours < 10 ? '0' + hours : hours;
    minutes = minutes < 10 ? '0' + minutes : minutes;
    
    if (statusBarTime) {
      statusBarTime.textContent = `${hours}:${minutes}`;
    }
  }
  
  // Start clock
  updateStatusBarClock();
  setInterval(updateStatusBarClock, 1000);

  /* ---------------------------------------------------- */
  /* 3. Global Toast Notifications                        */
  /* ---------------------------------------------------- */
  function showToast(message) {
    toastText.textContent = message;
    toastEl.classList.add('active');
    
    // Auto dismiss after 3 seconds
    setTimeout(() => {
      toastEl.classList.remove('active');
    }, 3000);
  }

  /* ---------------------------------------------------- */
  /* 4. Daily Medication Intake Tracker                  */
  /* ---------------------------------------------------- */
  const logIntakeBtn = document.getElementById('btn-log-intake');
  const dialFill = document.getElementById('progress-dial-fill');
  const dialNum = document.getElementById('progress-dial-num');
  const intakeAlert = document.getElementById('intake-alert-text');
  const intakeCountdown = document.getElementById('intake-countdown');

  function updateMedicationUI() {
    if (state.medication.isCompleted) {
      // Completed state
      dialFill.style.strokeDashoffset = '0'; // 100% full
      dialNum.textContent = '0,3';
      
      intakeAlert.innerHTML = '<span style="color: var(--success-green); font-weight:800;">Alle Einnahmen für heute erfasst ✔</span>';
      intakeCountdown.textContent = 'Hervorragend! Dein Dosierungsplan ist abgeschlossen.';
      
      logIntakeBtn.innerHTML = `
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
        Alle Einnahmen erfasst
      `;
      logIntakeBtn.classList.add('taken');
      logIntakeBtn.disabled = true;
    } else {
      // Initial 1/3 eingenommen state (0.1g)
      // Circumference of radius 36 circle is 2 * pi * 36 ≈ 226
      // 0.1g is 1/3 of 0.3g = 33%. Dashoffset = 226 * (1 - 0.33) ≈ 151
      dialFill.style.strokeDashoffset = '151';
      dialNum.textContent = '0,1';
      
      intakeAlert.innerHTML = 'Nächste Dosis: <strong>Abend-Dosis (0,2g)</strong>';
      intakeCountdown.innerHTML = 'Um <strong>21:00 Uhr</strong> (In ca. 2 Stunden)';
      
      logIntakeBtn.innerHTML = `
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
        </svg>
        Einnahme dokumentieren
      `;
      logIntakeBtn.classList.remove('taken');
      logIntakeBtn.disabled = false;
    }
  }

  if (logIntakeBtn) {
    logIntakeBtn.addEventListener('click', () => {
      if (!state.medication.isCompleted) {
        state.medication.isCompleted = true;
        state.medication.currentIntake = 0.3;
        state.medication.dosesTakenToday = 2;
        
        updateMedicationUI();
        showToast('Dosis von 0,2g enua 22/1 FPW CA erfolgreich erfasst!');
        
        // Slightly boost Sunday wellbeing in the chart dynamically
        state.wellbeingHistory[6].wellbeing = 9;
        state.wellbeingHistory[6].pain = 2;
        drawProgressChart();
      }
    });
  }

  // Run initial state update
  updateMedicationUI();

  /* ---------------------------------------------------- */
  /* 5. Wellbeing Sliders & Questionnaire                 */
  /* ---------------------------------------------------- */
  const sliders = document.querySelectorAll('.range-slider');
  const textareaNote = document.getElementById('survey-note');
  const btnSaveSurvey = document.getElementById('btn-save-survey');

  // Slider interactive numeric indicator update
  sliders.forEach(slider => {
    slider.addEventListener('input', (e) => {
      const valDisplay = document.getElementById(`${slider.id}-val`);
      if (valDisplay) {
        valDisplay.textContent = `${e.target.value}/10`;
      }
    });
  });

  if (btnSaveSurvey) {
    btnSaveSurvey.addEventListener('click', () => {
      const painVal = parseInt(document.getElementById('slider-pain').value);
      const sleepVal = parseInt(document.getElementById('slider-sleep').value);
      const moodVal = parseInt(document.getElementById('slider-mood').value);
      const sideEffectsVal = parseInt(document.getElementById('slider-side').value);
      
      // Calculate averaged wellbeing (Sleep + Mood) scaled out of 10
      // Sleep & Mood are positive indicators, Side effects and pain are negative indicators
      const averageWellbeing = Math.round((sleepVal + moodVal) / 2);
      
      // Update Sunday values (Today) in historical state
      state.wellbeingHistory[6].wellbeing = averageWellbeing;
      state.wellbeingHistory[6].pain = painVal;
      
      // Dynamic chart update
      drawProgressChart();
      
      // Store note in simulated storage
      const noteText = textareaNote.value.trim();
      if (noteText) {
        localStorage.setItem('bloomwell_daily_note', noteText);
      }
      
      showToast('Wohlbefinden & Notiz erfolgreich gespeichert!');
      
      // Clear note field optionally or indicate success
      textareaNote.style.borderColor = 'var(--success-green)';
      setTimeout(() => {
        textareaNote.style.borderColor = 'transparent';
      }, 2000);
    });
  }

  /* ---------------------------------------------------- */
  /* 6. Dynamic Custom SVG Progress Line Chart            */
  /* ---------------------------------------------------- */
  function drawProgressChart() {
    const chartContainer = document.querySelector('.svg-chart-container');
    if (!chartContainer) return;

    // Viewport coordinates
    const width = 330;
    const height = 110;
    const paddingLeft = 20;
    const paddingRight = 10;
    const paddingTop = 15;
    const paddingBottom = 15;

    // Data dimensions
    const numPoints = state.wellbeingHistory.length;
    const xSpacing = (width - paddingLeft - paddingRight) / (numPoints - 1);
    
    // Scale functions: input 1-10, output y coordinate. Higher value = lower pixel coordinate (top of chart)
    const scaleY = (val) => {
      const chartHeight = height - paddingTop - paddingBottom;
      return height - paddingBottom - (chartHeight * (val - 1) / 9);
    };

    // Calculate coordinates for Wellbeing
    const wellbeingPoints = state.wellbeingHistory.map((item, index) => ({
      x: paddingLeft + index * xSpacing,
      y: scaleY(item.wellbeing)
    }));

    // Calculate coordinates for Pain
    const painPoints = state.wellbeingHistory.map((item, index) => ({
      x: paddingLeft + index * xSpacing,
      y: scaleY(item.pain)
    }));

    // Create SVG paths
    const makePathD = (points) => {
      if (points.length === 0) return '';
      let d = `M ${points[0].x} ${points[0].y}`;
      for (let i = 1; i < points.length; i++) {
        // Curve calculation (cubic bezier interpolation for premium smooth look)
        const cpX1 = points[i-1].x + xSpacing / 3;
        const cpY1 = points[i-1].y;
        const cpX2 = points[i].x - xSpacing / 3;
        const cpY2 = points[i].y;
        d += ` C ${cpX1} ${cpY1}, ${cpX2} ${cpY2}, ${points[i].x} ${points[i].y}`;
      }
      return d;
    };

    // Construct SVG string
    let svgContent = `
      <svg viewBox="0 0 ${width} ${height}" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
        <!-- Horizontal Grid Lines -->
        <line x1="${paddingLeft}" y1="${scaleY(1)}" x2="${width - paddingRight}" y2="${scaleY(1)}" class="chart-grid" />
        <line x1="${paddingLeft}" y1="${scaleY(5)}" x2="${width - paddingRight}" y2="${scaleY(5)}" class="chart-grid" />
        <line x1="${paddingLeft}" y1="${scaleY(10)}" x2="${width - paddingRight}" y2="${scaleY(10)}" class="chart-grid" />
        
        <!-- Y-Axis Labels -->
        <text x="${paddingLeft - 6}" y="${scaleY(10) + 3}" text-anchor="end" class="chart-axis-lbl">10</text>
        <text x="${paddingLeft - 6}" y="${scaleY(5) + 3}" text-anchor="end" class="chart-axis-lbl">5</text>
        <text x="${paddingLeft - 6}" y="${scaleY(1) + 3}" text-anchor="end" class="chart-axis-lbl">1</text>

        <!-- Lines -->
        <path d="${makePathD(wellbeingPoints)}" class="chart-line wellbeing" />
        <path d="${makePathD(painPoints)}" class="chart-line pain" />
        
        <!-- Dots and X Labels -->
    `;

    // Add dots and labels
    state.wellbeingHistory.forEach((item, index) => {
      const x = paddingLeft + index * xSpacing;
      const yW = scaleY(item.wellbeing);
      const yP = scaleY(item.pain);
      
      // X Axis Label
      svgContent += `
        <text x="${x}" y="${height - 2}" text-anchor="middle" class="chart-axis-lbl">${item.day}</text>
      `;

      // Wellbeing Dot
      svgContent += `
        <circle cx="${x}" cy="${yW}" r="4" class="chart-dot wellbeing" data-val="${item.wellbeing}" />
      `;

      // Pain Dot
      svgContent += `
        <circle cx="${x}" cy="${yP}" r="4" class="chart-dot pain" data-val="${item.pain}" />
      `;
    });

    svgContent += `</svg>`;
    chartContainer.innerHTML = svgContent;
  }

  // Draw chart initially
  drawProgressChart();

  /* ---------------------------------------------------- */
  /* 7. Appointment Booking & Modal Controller            */
  /* ---------------------------------------------------- */
  const bookingModal = document.getElementById('booking-modal');
  const btnCloseModal = document.getElementById('btn-close-modal');
  
  const bookingStep1 = document.getElementById('booking-step-1');
  const bookingStep2 = document.getElementById('booking-step-2');
  const bookingStep3 = document.getElementById('booking-step-3');
  
  const doctorsList = document.querySelectorAll('.doctor-item');
  const datePills = document.querySelectorAll('.date-pill');
  const slotBtns = document.querySelectorAll('.slot-btn');
  
  const btnConfirmBooking = document.getElementById('btn-confirm-booking');
  const appointmentsList = document.getElementById('appointments-list');

  // Trigger Booking Modal
  const serviceCards = document.querySelectorAll('.service-btn');
  serviceCards.forEach(card => {
    card.addEventListener('click', () => {
      const serviceName = card.getAttribute('data-service');
      const servicePrice = card.getAttribute('data-price');
      
      state.bookingWizard.selectedService = serviceName;
      state.bookingWizard.servicePrice = servicePrice;
      
      // Reset Wizard state
      state.bookingWizard.step = 1;
      state.bookingWizard.selectedDoctor = null;
      state.bookingWizard.selectedDate = null;
      state.bookingWizard.selectedTime = null;
      
      // Remove previous active state styles
      doctorsList.forEach(d => d.classList.remove('selected'));
      datePills.forEach(d => d.classList.remove('selected'));
      slotBtns.forEach(s => s.classList.remove('selected'));
      
      showStep(1);
      
      bookingModal.classList.add('active');
    });
  });

  // Close modal
  if (btnCloseModal) {
    btnCloseModal.addEventListener('click', () => {
      bookingModal.classList.remove('active');
    });
  }

  // Click outside to close modal
  bookingModal.addEventListener('click', (e) => {
    if (e.target === bookingModal) {
      bookingModal.classList.remove('active');
    }
  });

  function showStep(stepNum) {
    state.bookingWizard.step = stepNum;
    
    bookingStep1.classList.remove('active');
    bookingStep2.classList.remove('active');
    bookingStep3.classList.remove('active');
    
    if (stepNum === 1) {
      bookingStep1.classList.add('active');
    } else if (stepNum === 2) {
      bookingStep2.classList.add('active');
    } else if (stepNum === 3) {
      bookingStep3.classList.add('active');
      
      // Populate step 3 confirmation fields
      document.getElementById('summary-service').textContent = state.bookingWizard.selectedService;
      document.getElementById('summary-doctor').textContent = state.bookingWizard.selectedDoctor;
      document.getElementById('summary-date').textContent = `${state.bookingWizard.selectedDate} um ${state.bookingWizard.selectedTime}`;
      document.getElementById('summary-price').textContent = state.bookingWizard.servicePrice;
    }
  }

  // Step 1: Doctor Select
  doctorsList.forEach(item => {
    item.addEventListener('click', () => {
      doctorsList.forEach(d => d.classList.remove('selected'));
      item.classList.add('selected');
      
      state.bookingWizard.selectedDoctor = item.getAttribute('data-doc-name');
      
      // Auto advance to step 2 after a tiny delay for premium feel
      setTimeout(() => {
        showStep(2);
      }, 350);
    });
  });

  // Step 2: Date Pill Select
  datePills.forEach(pill => {
    pill.addEventListener('click', () => {
      datePills.forEach(p => p.classList.remove('selected'));
      pill.classList.add('selected');
      
      const day = pill.querySelector('.date-day').textContent;
      const num = pill.querySelector('.date-num').textContent;
      state.bookingWizard.selectedDate = `${day}, ${num}. Juni 2026`;
      
      checkStep2Complete();
    });
  });

  // Step 2: Time Slot Select
  slotBtns.forEach(slot => {
    slot.addEventListener('click', () => {
      slotBtns.forEach(s => s.classList.remove('selected'));
      slot.classList.add('selected');
      
      state.bookingWizard.selectedTime = slot.getAttribute('data-time');
      
      checkStep2Complete();
    });
  });

  function checkStep2Complete() {
    if (state.bookingWizard.selectedDate && state.bookingWizard.selectedTime) {
      // Both selected, advance to step 3 summary
      setTimeout(() => {
        showStep(3);
      }, 350);
    }
  }

  // Step 3: Confirm Booking
  if (btnConfirmBooking) {
    btnConfirmBooking.addEventListener('click', () => {
      const newApp = {
        id: `app-${Date.now()}`,
        type: state.bookingWizard.selectedService,
        date: state.bookingWizard.selectedDate,
        time: state.bookingWizard.selectedTime,
        doctor: state.bookingWizard.selectedDoctor,
        price: state.bookingWizard.servicePrice,
        status: 'Bestätigt'
      };
      
      // Save in state
      state.appointments.unshift(newApp);
      
      // Add UI Element at the top of the appointment section list
      const appCard = document.createElement('div');
      appCard.className = 'bloomwell-card appointment-card';
      appCard.style.animation = 'fadeIn 0.5s ease-out forwards';
      appCard.innerHTML = `
        <span class="app-type">${newApp.type}</span>
        <h4 class="app-date">${newApp.date} • ${newApp.time}</h4>
        <p class="app-doctor">Behandelnder Arzt: ${newApp.doctor}</p>
        <div class="app-meta-row">
          <span class="app-price">Kosten: ${newApp.price}</span>
          <span class="app-status">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--success-green)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
            ${newApp.status}
          </span>
        </div>
      `;
      
      // Prepend to list
      if (appointmentsList) {
        // Remove empty state text if present
        const emptyStateText = appointmentsList.querySelector('.empty-state');
        if (emptyStateText) {
          emptyStateText.remove();
        }
        appointmentsList.insertBefore(appCard, appointmentsList.firstChild);
      }
      
      // Close booking sheet modal
      bookingModal.classList.remove('active');
      
      // Success toast
      showToast('Termin erfolgreich gebucht und eingetragen!');
    });
  }

  /* ---------------------------------------------------- */
  /* 8. Desktop Simulator Helper Functions                 */
  /* ---------------------------------------------------- */
  const btnSimNotification = document.getElementById('btn-sim-notification');
  const btnResetSimulation = document.getElementById('btn-reset-simulation');

  if (btnSimNotification) {
    btnSimNotification.addEventListener('click', () => {
      showToast('Erinnerung: Es ist Zeit für deine Abend-Dosis (0,2g)!');
      switchTab('screen-intake-tracker');
    });
  }

  if (btnResetSimulation) {
    btnResetSimulation.addEventListener('click', () => {
      // Reset State
      state.medication.isCompleted = false;
      state.medication.currentIntake = 0.1;
      state.medication.dosesTakenToday = 1;
      
      state.wellbeingHistory[6].wellbeing = 8;
      state.wellbeingHistory[6].pain = 3;
      
      // Reset sliders visually
      document.getElementById('slider-pain').value = 3;
      document.getElementById('slider-sleep').value = 8;
      document.getElementById('slider-mood').value = 8;
      document.getElementById('slider-side').value = 1;
      
      document.getElementById('slider-pain-val').textContent = '3/10';
      document.getElementById('slider-sleep-val').textContent = '8/10';
      document.getElementById('slider-mood-val').textContent = '8/10';
      document.getElementById('slider-side-val').textContent = '1/10';
      
      textareaNote.value = '';
      
      // Remove any booked appointments we added
      if (appointmentsList) {
        appointmentsList.innerHTML = `
          <div class="bloomwell-card appointment-card">
            <span class="app-type">Telemedizin Folgetermin</span>
            <h4 class="app-date">Donnerstag, 28. Mai 2026 • 15:30 Uhr</h4>
            <p class="app-doctor">Behandelnder Arzt: Dr. med. Anja Weber (Teleärztin)</p>
            <div class="app-meta-row">
              <span class="app-price">Kosten: Inklusive (Therapie-Begleitung)</span>
              <span class="app-status">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--success-green)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
                Bestätigt
              </span>
            </div>
          </div>
        `;
      }
      
      updateMedicationUI();
      drawProgressChart();
      switchTab('screen-medikamente');
      showToast('Simulationsdaten zurückgesetzt!');
    });
  }

});
