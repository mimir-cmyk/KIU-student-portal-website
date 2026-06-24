'use strict';


/*
   1. DOM HELPERS */
const qs = (selector, scope = document) => scope.querySelector(selector);
const qsa = (selector, scope = document) => [...scope.querySelectorAll(selector)];

const slugify = (str) =>
  str.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

/* 
   2. TOAST NOTIFICATIONS
    */
const toastStack = qs('#toastStack');

const showToast = (message, type = 'info', duration = 3500) => {
  const toast = document.createElement('div');
  toast.className = `toast toast--${type}`;
  toast.innerHTML = `
    <span class="toast-msg">${message}</span>
    <button class="toast-close" aria-label="Dismiss">&times;</button>
  `;
  toastStack.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('show'));

  const remove = () => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  };
  qs('.toast-close', toast).addEventListener('click', remove);
  setTimeout(remove, duration);
};

/* 
   3. MOBILE NAVIGATION + SCROLL EFFECTS
    */
const navLinks = qs('#navLinks');
const openMenuBtn = qs('#openMenuBtn');
const closeMenuBtn = qs('#closeMenuBtn');
const navAnchors = qsa('#navLinks a');
const siteNav = qs('nav');
const sectionsWithId = qsa('section[id]');

const openMenu = () => navLinks.classList.add('active');
const closeMenu = () => navLinks.classList.remove('active');

openMenuBtn?.addEventListener('click', openMenu);
closeMenuBtn?.addEventListener('click', closeMenu);
navAnchors.forEach((a) => a.addEventListener('click', closeMenu));

document.addEventListener('click', (e) => {
  const clickedOutside = navLinks.classList.contains('active') &&
    !navLinks.contains(e.target) &&
    e.target !== openMenuBtn;
  if (clickedOutside) closeMenu();
});

window.addEventListener('scroll', () => {
  siteNav.classList.toggle('scrolled', window.scrollY > 40);
}, { passive: true });

// Highlight the nav link matching the section currently in view
const sectionObserver = new IntersectionObserver((entries) => {
  entries.forEach(({ isIntersecting, target }) => {
    if (!isIntersecting) return;
    const { id } = target;
    navAnchors.forEach((a) => {
      a.classList.toggle('nav-active', a.getAttribute('href') === `#${id}`);
    });
  });
}, { rootMargin: '-45% 0px -50% 0px' });

sectionsWithId.forEach((section) => sectionObserver.observe(section));

/* 
   4. ANIMATED STAT COUNTERS — Callback pattern
    */

// animateCounter accepts a completion CALLBACK — classic callback-style
// async control flow, separate from the Promise/async-await examples below.
function animateCounter(el, target, suffix, callback) {
  if (!el) return;
  const duration = 1400;
  const startTime = performance.now();

  function step(now) {
    const progress = Math.min((now - startTime) / duration, 1);
    const value = Math.floor(target * progress);
    el.textContent = `${value}${suffix}`;

    if (progress < 1) {
      requestAnimationFrame(step);
    } else {
      el.textContent = `${target}${suffix}`;
      if (typeof callback === 'function') callback(target);
    }
  }
  requestAnimationFrame(step);
}

let countersStarted = false;
const startCounters = () => {
  if (countersStarted) return;
  countersStarted = true;

  animateCounter(qs('#statFounded'), 2020, '', () => {
    console.log('Founded counter finished.');
  });

  const programCount = qsa('.program-card').length;
  animateCounter(qs('#statPrograms'), programCount, '+', () => {
    console.log(`Programs counter finished at ${programCount}.`);
  });
};

const statsSection = qs('#stats');
if (statsSection) {
  const statsObserver = new IntersectionObserver((entries) => {
    entries.forEach(({ isIntersecting }) => {
      if (isIntersecting) {
        startCounters();
        statsObserver.disconnect();
      }
    });
  }, { threshold: 0.4 });
  statsObserver.observe(statsSection);
}

/* 
   5. PROGRAM BOOKMARKING — localStorage + spread/rest
    */
const SAVED_KEY = 'kiu_saved_programs';

const getSavedPrograms = () => {
  try {
    return JSON.parse(localStorage.getItem(SAVED_KEY)) || [];
  } catch {
    return [];
  }
};

const setSavedPrograms = (list) => {
  localStorage.setItem(SAVED_KEY, JSON.stringify(list));
  updateSavedBadge();
};

const isProgramSaved = (title) => getSavedPrograms().includes(title);

const toggleSavedProgram = (title) => {
  const current = getSavedPrograms();
  const next = isProgramSaved(title)
    ? current.filter((t) => t !== title)
    : [...current, title]; // spread to append immutably
  setSavedPrograms(next);
  return next.includes(title);
};

const updateSavedBadge = () => {
  const countEl = qs('#savedCount');
  if (countEl) countEl.textContent = getSavedPrograms().length;
};

const syncBookmarkIcons = () => {
  qsa('.program-card').forEach((card) => {
    const title = qs('h3', card).textContent.trim();
    const btn = qs('.save-btn', card);
    if (!btn) return;
    const saved = isProgramSaved(title);
    btn.classList.toggle('saved', saved);
    qs('i', btn).className = `fa-${saved ? 'solid' : 'regular'} fa-heart`;
  });
};

const initBookmarkButtons = () => {
  qsa('.program-card').forEach((card) => {
    const title = qs('h3', card).textContent.trim();
    const wrap = qs('.card-img-wrap', card);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'save-btn';
    btn.setAttribute('aria-label', `Save ${title}`);
    const saved = isProgramSaved(title);
    if (saved) btn.classList.add('saved');
    btn.innerHTML = `<i class="fa-${saved ? 'solid' : 'regular'} fa-heart"></i>`;

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const nowSaved = toggleSavedProgram(title);
      btn.classList.toggle('saved', nowSaved);
      qs('i', btn).className = `fa-${nowSaved ? 'solid' : 'regular'} fa-heart`;
      showToast(
        nowSaved ? `${title} added to your saved programs` : `${title} removed from saved programs`,
        nowSaved ? 'success' : 'info'
      );
      renderSidePanel();
    });

    wrap.appendChild(btn);
  });
  updateSavedBadge();
};

/* 
   6. "READ MORE" PROGRAM MODAL
    */
const programModal = qs('#programModal');
const programModalContent = qs('#programModalContent');

const LEVEL_LABELS = {
  bachelor: "Bachelor's Degree",
  master: "Master's Degree",
  single: 'Single-Cycle Degree',
};
const LEVEL_DURATION = { bachelor: '4 years', master: '2 years', single: '6 years' };

const closeProgramModal = () => {
  programModal.classList.remove('open');
  programModal.setAttribute('aria-hidden', 'true');
};

const openProgramModal = (card) => {
  const title = qs('h3', card).textContent.trim();
  const description = qs('.card-body p', card).textContent.trim();
  const { src: imgSrc } = qs('img', card);

  // array destructuring + spread: pull the matching level class out of classList
  const [levelClass] = [...card.classList].filter((c) => c in LEVEL_LABELS);
  const level = levelClass || 'bachelor';

  programModalContent.innerHTML = `
    <img src="${imgSrc}" alt="${title}" class="modal-img">
    <span class="card-badge modal-badge">${LEVEL_LABELS[level]}</span>
    <h2>${title}</h2>
    <p>${description}</p>
    <ul class="modal-facts">
      <li><strong>Duration:</strong> ${LEVEL_DURATION[level]}</li>
      <li><strong>Language of instruction:</strong> English</li>
      <li><strong>Location:</strong> Kutaisi, Georgia</li>
    </ul>
    <div class="modal-actions">
      <button type="button" class="submit-btn" id="modalApplyBtn">Apply for this Program</button>
    </div>
  `;

  programModal.classList.add('open');
  programModal.setAttribute('aria-hidden', 'false');

  qs('#modalApplyBtn').addEventListener('click', () => {
    closeProgramModal();
    jumpToApplicationFor(title, level);
  });
};

qs('#programModalClose').addEventListener('click', closeProgramModal);
programModal.addEventListener('click', (e) => {
  if (e.target === programModal) closeProgramModal();
});

// Event delegation: one listener handles every "Read More" link, present or future
qs('.cards-grid').addEventListener('click', (e) => {
  const link = e.target.closest('.read-more');
  if (!link) return;
  e.preventDefault();
  openProgramModal(link.closest('.program-card'));
});

const jumpToApplicationFor = (title, level) => {
  const levelSelect = qs('#level');
  const programSelect = qs('#program');

  levelSelect.value = level;

  const match = qsa('option', programSelect).find(
    (opt) => opt.textContent.trim() === title
  );
  if (match) programSelect.value = match.value;

  qs('#admissions').scrollIntoView({ behavior: 'smooth' });
  showToast(`Pre-filled the application for ${title}`, 'success');
};

/* 
   7. GALLERY LIGHTBOX
    */
const lightbox = qs('#galleryLightbox');
const lightboxStage = qs('#lightboxStage');
let galleryItems = [];
let currentIndex = 0;

const buildGalleryItems = () =>
  qsa('.gallery-item').map((item) => {
    const media = qs('img, video', item);
    const { tagName } = media;
    const label = qs('.gallery-overlay span', item)?.textContent ?? '';
    return {
      type: tagName === 'IMG' ? 'image' : 'video',
      src: tagName === 'IMG' ? media.src : qs('source', media).src,
      label,
    };
  });

const renderLightbox = () => {
  const { type, src, label } = galleryItems[currentIndex];
  lightboxStage.innerHTML =
    type === 'image'
      ? `<img src="${src}" alt="${label}">`
      : `<video src="${src}" autoplay loop muted playsinline controls></video>`;

  const caption = document.createElement('p');
  caption.className = 'lightbox-caption';
  caption.textContent = `${label} (${currentIndex + 1}/${galleryItems.length})`;
  lightboxStage.appendChild(caption);
};

const openLightbox = (index) => {
  galleryItems = buildGalleryItems();
  currentIndex = index;
  renderLightbox();
  lightbox.classList.add('open');
  lightbox.setAttribute('aria-hidden', 'false');
};

const closeLightbox = () => {
  lightbox.classList.remove('open');
  lightbox.setAttribute('aria-hidden', 'true');
  lightboxStage.innerHTML = '';
};

const showRelative = (step) => {
  currentIndex = (currentIndex + step + galleryItems.length) % galleryItems.length;
  renderLightbox();
};

qsa('.gallery-item').forEach((item, index) => {
  item.addEventListener('click', () => openLightbox(index));
});
qs('#lightboxClose').addEventListener('click', closeLightbox);
qs('#lightboxPrev').addEventListener('click', () => showRelative(-1));
qs('#lightboxNext').addEventListener('click', () => showRelative(1));
lightbox.addEventListener('click', (e) => {
  if (e.target === lightbox) closeLightbox();
});

document.addEventListener('keydown', (e) => {
  if (!lightbox.classList.contains('open')) return;
  if (e.key === 'Escape') closeLightbox();
  if (e.key === 'ArrowRight') showRelative(1);
  if (e.key === 'ArrowLeft') showRelative(-1);
});

/* 
   8. SIDE PANEL — Saved Programs / My Applications
    */
const sidePanel = qs('#savedPanel');
const sidePanelBackdrop = qs('#sidePanelBackdrop');
const sidePanelBody = qs('#savedPanelBody');
const tabButtons = qsa('.tab-btn');
let activeTab = 'saved';

const openSidePanel = () => {
  sidePanel.classList.add('open');
  sidePanelBackdrop.classList.add('open');
  renderSidePanel();
};
const closeSidePanel = () => {
  sidePanel.classList.remove('open');
  sidePanelBackdrop.classList.remove('open');
};

qs('#savedPanelBtn').addEventListener('click', openSidePanel);
qs('#savedPanelClose').addEventListener('click', closeSidePanel);
sidePanelBackdrop.addEventListener('click', closeSidePanel);

tabButtons.forEach((btn) =>
  btn.addEventListener('click', () => {
    activeTab = btn.dataset.tab;
    tabButtons.forEach((b) => b.classList.toggle('active', b === btn));
    renderSidePanel();
  })
);

function renderSidePanel() {
  if (activeTab === 'saved') {
    const saved = getSavedPrograms();
    sidePanelBody.innerHTML = saved.length
      ? saved
          .map(
            (title) => `
          <div class="panel-item">
            <span>${title}</span>
            <div class="panel-item-actions">
              <button class="panel-link" data-apply="${title}">Apply</button>
              <button class="panel-remove" data-remove="${title}" aria-label="Remove">&times;</button>
            </div>
          </div>`
          )
          .join('')
      : `<p class="panel-empty">No saved programs yet. Tap the heart on any program card to save it here.</p>`;
  } else {
    const apps = getApplications();
    sidePanelBody.innerHTML = apps.length
      ? [...apps]
          .reverse()
          .map(
            ({ fname, lname, programLabel, reference, submittedAt }) => `
          <div class="panel-item panel-item--app">
            <div>
              <strong>${fname} ${lname}</strong>
              <span class="panel-sub">${programLabel}</span>
              <span class="panel-sub">Ref: ${reference}</span>
            </div>
            <span class="panel-date">${new Date(submittedAt).toLocaleDateString()}</span>
          </div>`
          )
          .join('')
      : `<p class="panel-empty">You haven't submitted an application yet.</p>`;
  }
}

sidePanelBody.addEventListener('click', (e) => {
  const { apply, remove } = e.target.dataset;

  if (apply) {
    const match = qsa('.program-card').find(
      (card) => qs('h3', card).textContent.trim() === apply
    );
    const level = match
      ? [...match.classList].find((c) => c in LEVEL_LABELS) || 'bachelor'
      : 'bachelor';
    closeSidePanel();
    jumpToApplicationFor(apply, level);
  }

  if (remove) {
    toggleSavedProgram(remove);
    syncBookmarkIcons();
    renderSidePanel();
  }
});

/* 
   9. COUNTRY DROPDOWN — Fetch API + Promise chain (.then / .catch)
    */
const FALLBACK_COUNTRIES = [
  'Georgia', 'Germany', 'United States', 'United Kingdom', 'Turkey',
  'Ukraine', 'Azerbaijan', 'Armenia', 'India', 'Nigeria', 'Poland',
  'France', 'Italy', 'Spain', 'China', 'Israel', 'Iran',
];

const populateCountrySelect = (countryNames) => {
  const select = qs('#country');
  select.innerHTML = '<option value="" disabled selected>Select your country</option>';
  countryNames.forEach((name) => {
    const opt = document.createElement('option');
    opt.value = name;
    opt.textContent = name;
    select.appendChild(opt);
  });

  // if a draft was saved before the list finished loading, re-apply it now
  const draftRaw = sessionStorage.getItem(DRAFT_KEY);
  if (draftRaw) {
    try {
      const { country } = JSON.parse(draftRaw);
      if (country) select.value = country;
    } catch {
      /* ignore malformed draft */
    }
  }
};

const loadCountries = () => {
  fetch('https://date.nager.at/api/v3/AvailableCountries')
    .then((response) => {
      if (!response.ok) throw new Error(`Request failed with status ${response.status}`);
      return response.json();
    })
    .then((countries) => {
      const names = countries
        .map(({ name }) => name) // object destructuring
        .sort((a, b) => a.localeCompare(b));

      populateCountrySelect(names);

      const statEl = qs('#statCountries');
      animateCounter(statEl, names.length, '+', () => {
        console.log(`Countries counter finished at ${names.length}.`);
      });
    })
    .catch((error) => {
      // Fail quietly: log it for developers, fall back for the user, no popup.
      console.warn('Country list fetch failed, using fallback list:', error);
      populateCountrySelect(FALLBACK_COUNTRIES);
      animateCounter(qs('#statCountries'), FALLBACK_COUNTRIES.length, '+', () => {});
    });
};

/* 
   10. FORM VALIDATION (callback pattern) + CHARACTER COUNTER
    */
const form = qs('.admission-form');
const motivationInput = qs('#motivation');
const motivationCounter = qs('#motivationCounter');
const MAX_MOTIVATION_CHARS = 600;

motivationInput.addEventListener('input', () => {
  const { length } = motivationInput.value;
  motivationCounter.textContent = `${length} / ${MAX_MOTIVATION_CHARS} characters`;
  motivationCounter.classList.toggle('over-limit', length > MAX_MOTIVATION_CHARS);
});

// validateField runs each rule in turn and reports the result through a CALLBACK
const validateField = (value, rules, callback) => {
  for (const rule of rules) {
    if (!rule.test(value)) {
      callback(false, rule.message);
      return;
    }
  }
  callback(true, '');
};

const showFieldError = (input, message) => {
  let error = input.parentElement.querySelector('.field-error');
  if (!message) {
    error?.remove();
    input.classList.remove('invalid');
    return;
  }
  if (!error) {
    error = document.createElement('small');
    error.className = 'field-error';
    input.parentElement.appendChild(error);
  }
  error.textContent = message;
  input.classList.add('invalid');
};

const FIELD_RULES = {
  fname: [{ test: (v) => v.trim().length >= 2, message: 'Enter at least 2 characters.' }],
  lname: [{ test: (v) => v.trim().length >= 2, message: 'Enter at least 2 characters.' }],
  email: [{ test: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), message: 'Enter a valid email address.' }],
};

Object.entries(FIELD_RULES).forEach(([id, rules]) => {
  const input = qs(`#${id}`);
  input.addEventListener('blur', () => {
    validateField(input.value, rules, (isValid, message) => {
      showFieldError(input, isValid ? '' : message);
    });
  });
});

/* 
   11. DRAFT AUTOSAVE — sessionStorage (cleared at end of browser session)
    */
const DRAFT_KEY = 'kiu_application_draft';

const collectFormData = () => {
  const data = new FormData(form);
  const entries = Object.fromEntries(data.entries());
  const docs = data.getAll('docs'); // multi-value checkbox group
  return { ...entries, docs }; // spread + override with the real array
};

let draftTimer = null;
const scheduleDraftSave = () => {
  clearTimeout(draftTimer);
  draftTimer = setTimeout(() => {
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(collectFormData()));
  }, 500); // debounced save, callback fired by setTimeout
};

form.addEventListener('input', scheduleDraftSave);
form.addEventListener('change', scheduleDraftSave);

const restoreDraft = () => {
  const raw = sessionStorage.getItem(DRAFT_KEY);
  if (!raw) return;

  let draft;
  try {
    draft = JSON.parse(raw);
  } catch {
    return;
  }

  const { docs = [], ...fields } = draft; // destructuring + rest

  Object.entries(fields).forEach(([name, value]) => {
    const field = form.elements[name];
    if (!field) return;
    if (field instanceof RadioNodeList) {
      [...field].forEach((radio) => { radio.checked = radio.value === value; });
    } else {
      field.value = value;
    }
  });

  docs.forEach((value) => {
    const checkbox = qs(`input[name="docs"][value="${value}"]`, form);
    if (checkbox) checkbox.checked = true;
  });

  motivationInput.dispatchEvent(new Event('input'));

  const banner = document.createElement('div');
  banner.className = 'draft-banner';
  banner.innerHTML = `
    <span>We restored your unfinished application draft.</span>
    <button type="button" id="discardDraftBtn">Discard &amp; start over</button>
  `;
  form.prepend(banner);

  qs('#discardDraftBtn', banner).addEventListener('click', () => {
    sessionStorage.removeItem(DRAFT_KEY);
    form.reset();
    motivationInput.dispatchEvent(new Event('input'));
    banner.remove();
    showToast('Draft discarded.', 'info');
  });

  showToast('Draft restored from your last visit.', 'info');
};

/* 
   12. FORM SUBMISSION — Async/Await + localStorage persistence
    */
const APPLICATIONS_KEY = 'kiu_applications';

const getApplications = () => {
  try {
    return JSON.parse(localStorage.getItem(APPLICATIONS_KEY)) || [];
  } catch {
    return [];
  }
};

const saveApplication = (application) => {
  localStorage.setItem(APPLICATIONS_KEY, JSON.stringify([...getApplications(), application]));
};

const generateReference = () =>
  `KIU-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;

// Simulated network request — a genuine Promise the async function below awaits
const submitToServer = (payload) =>
  new Promise((resolve, reject) => {
    setTimeout(() => {
      const networkOk = Math.random() > 0.08; // ~92% simulated success rate
      if (networkOk) {
        resolve({ status: 'ok', receivedAt: Date.now() });
      } else {
        reject(new Error('The admissions server did not respond. Please try again.'));
      }
    }, 1200);
  });

// rest parameter collects every required field passed in
const validateAll = (...inputs) =>
  inputs.every((input) => {
    if (!input.checkValidity()) {
      input.reportValidity();
      return false;
    }
    return true;
  });

const submitFeedback = qs('#submitFeedback');
const submitBtn = qs('.submit-btn');

form.addEventListener('submit', async (event) => {
  event.preventDefault();

  const requiredInputs = qsa('input[required], select[required], textarea[required]', form);
  if (!validateAll(...requiredInputs)) {
    showToast('Please complete all required fields.', 'error');
    return;
  }

  const formSnapshot = collectFormData();
  const { fname, program, docs = [] } = formSnapshot;

  if (docs.length === 0) {
    showToast('Please select at least one available document.', 'error');
    return;
  }

  const programLabel =
    qsa('#program option').find((opt) => opt.value === program)?.textContent ?? program;

  submitBtn.disabled = true;
  submitBtn.textContent = 'Submitting…';

  try {
    const response = await submitToServer(formSnapshot);

    const application = {
      ...formSnapshot,
      programLabel,
      reference: generateReference(),
      submittedAt: response.receivedAt,
    };

    saveApplication(application);
    sessionStorage.removeItem(DRAFT_KEY);
    qs('.draft-banner')?.remove();

    submitFeedback.innerHTML = `Application submitted! Your reference number is <strong>${application.reference}</strong>. Keep it for your records.`;
    submitFeedback.classList.add('visible');
    showToast(`Thanks, ${fname}! Your application was submitted.`, 'success');

    form.reset();
    motivationInput.dispatchEvent(new Event('input'));
    renderSidePanel();
  } catch (error) {
    showToast(error.message, 'error');
    submitFeedback.classList.remove('visible');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Submit Application';
  }
});

/* 
   13. LANGUAGE SWITCH — localStorage
    */
const LANG_KEY = 'kiu_lang';
const langButtons = { en: qs('#langEn'), ge: qs('#langGe') };

const setActiveLang = (lang) => {
  Object.entries(langButtons).forEach(([key, el]) => {
    el?.classList.toggle('lang-active', key === lang);
  });
};

const initLang = () => {
  setActiveLang(localStorage.getItem(LANG_KEY) || 'en');
};

langButtons.en?.addEventListener('click', (e) => {
  e.preventDefault();
  localStorage.setItem(LANG_KEY, 'en');
  setActiveLang('en');
  showToast('Language preference saved: English', 'info');
});

langButtons.ge?.addEventListener('click', (e) => {
  e.preventDefault();
  localStorage.setItem(LANG_KEY, 'ge');
  setActiveLang('ge');
  showToast('Language preference saved: ქართული', 'info');
});

/* 
   14. INIT
    */
const init = () => {
  initBookmarkButtons();
  loadCountries();
  initLang();
  restoreDraft();
  updateSavedBadge();
};

init();
