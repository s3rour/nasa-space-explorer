const APOD_URL = 'https://science.nasa.gov/wp-json/wp/v2/apod-basic';

const startInput = document.getElementById('startDate');
const endInput = document.getElementById('endDate');
const gallery = document.getElementById('gallery');
const fetchButton = document.querySelector('.filters button');
const spaceFactText = document.getElementById('spaceFactText');
const modal = document.getElementById('modal');
const modalImage = document.getElementById('modalImage');
const modalVideo = document.getElementById('modalVideo');
const modalLink = document.getElementById('modalLink');
const modalTitle = document.getElementById('modalTitle');
const modalDate = document.querySelector('.modal-date');
const modalDescription = document.querySelector('.modal-description');
const modalClose = document.querySelector('.modal-close');

const facts = [
  'Venus spins backward: the Sun rises in the west there.',
  'A day on Venus is longer than a year on Venus.',
  'Neutron stars can spin 600 times per second.',
  'Jupiter is so large it could fit over 1,300 Earths inside.',
  'Mars has the largest dust storms in the solar system.',
  'A single spoonful of neutron star material would weigh about 6 billion tons.',
  'Saturn is the least dense planet; it would float in water.',
  'The Great Red Spot is a giant storm on Jupiter that has lasted centuries.',
  'Pluto has a heart-shaped glacier that is the size of Texas and Oklahoma.',
  'One day on Mercury is twice as long as one year on Mercury.',
];

showRandomFact();

// Call the setupDateInputs function from dateRange.js
// This sets up the date pickers to:
// - Default to a range of 9 days (from 9 days ago to today)
// - Restrict dates to NASA's image archive (starting from 1995)
setupDateInputs(startInput, endInput);

fetchButton.addEventListener('click', () => {
  const startDate = startInput.value;
  const endDate = endInput.value;
  getSpaceImages(startDate, endDate);
});

modalClose.addEventListener('click', hideModal);
modal.addEventListener('click', event => {
  if (event.target === modal || event.target.classList.contains('modal-backdrop')) {
    hideModal();
  }
});

function showRandomFact() {
  const fact = facts[Math.floor(Math.random() * facts.length)];
  spaceFactText.textContent = fact;
}

function renderGallery(items) {
  if (!items || items.length === 0) {
    gallery.innerHTML = `
      <div class="placeholder">
        <div class="placeholder-icon">🔭</div>
        <p>No images found for that range. Try a different date range.</p>
      </div>
    `;
    return;
  }

  gallery.innerHTML = items
    .map(item => {
      const safeExplanation = item.explanation.length > 120
        ? `${item.explanation.slice(0, 120).trim()}...`
        : item.explanation;

      if (item.media_type === 'image') {
        return `
          <article class="gallery-item" data-title="${escapeHtml(item.title)}" data-date="${item.date}" data-explanation="${escapeHtml(item.explanation)}" data-image="${escapeHtml(item.url)}" data-type="image">
            <img src="${escapeHtml(item.url)}" alt="${escapeHtml(item.title)}" />
            <div class="gallery-item-content">
              <h2>${escapeHtml(item.title)}</h2>
              <p class="date-label">${item.date}</p>
              <p>${escapeHtml(safeExplanation)}</p>
            </div>
          </article>
        `;
      }

      const videoSource = item.url || item.thumbnail_url || '';
      const externalLink = item.url || item.service_version || '';

      return `
        <article class="gallery-item video-item" data-title="${escapeHtml(item.title)}" data-date="${item.date}" data-explanation="${escapeHtml(item.explanation)}" data-video="${escapeHtml(item.url)}" data-type="video">
          <div class="video-card">
            <div class="video-icon">🎥</div>
            <p class="video-label">Video Entry</p>
            <p>${escapeHtml(item.title)}</p>
          </div>
          <div class="gallery-item-content">
            <h2>${escapeHtml(item.title)}</h2>
            <p class="date-label">${item.date}</p>
            <p>${escapeHtml(safeExplanation)}</p>
            <p class="video-link-text">Click to watch or open in a new tab.</p>
          </div>
        </article>
      `;
    })
    .join('');

  document.querySelectorAll('.gallery-item').forEach(item => {
    item.addEventListener('click', () => {
      const type = item.dataset.type;
      if (type === 'image') {
        openModal({
          image: item.dataset.image,
          title: item.dataset.title,
          date: item.dataset.date,
          explanation: item.dataset.explanation,
          type: 'image',
        });
      } else if (type === 'video') {
        openModal({
          video: item.dataset.video,
          title: item.dataset.title,
          date: item.dataset.date,
          explanation: item.dataset.explanation,
          type: 'video',
        });
      }
    });
  });
}

// Adapt APOD Basic to the fields used by the existing gallery.
function normalizeApod(item) {
  const parser = new DOMParser();
  const explanation = parser.parseFromString(item.explanation || '', 'text/html');
  const media = parser.parseFromString(item.basic_html || '', 'text/html');
  const isImage = item.media_type === 'image';
  const video = media.querySelector('iframe[src], video[src], video source[src], embed[src]');
  return {
    ...item,
    explanation: explanation.body.textContent.trim(),
    media_type: isImage ? 'image' : 'video',
    url: isImage
      ? (item.hdurl || media.querySelector('img[src]')?.getAttribute('src') || '')
      : (video?.getAttribute('src') || item.permalink || item.url || ''),
  };
}

function showLoading() {
  gallery.innerHTML = `
    <div class="placeholder">
      <div class="placeholder-icon">⌛</div>
      <p>🔄 Loading space photos…</p>
    </div>
  `;
}

async function getSpaceImages(startDate, endDate) {
  if (!startDate || !endDate) {
    return;
  }

  showLoading();

  const params = new URLSearchParams({
    date_from: startDate.slice(2).replace(/-/g, ''),
    date_to: endDate.slice(2).replace(/-/g, ''),
    per_page: '25',
  });

  try {
    const data = [];
    let totalPages = 1;
    for (let page = 1; page <= totalPages; page++) {
      params.set('page', String(page));
      const response = await fetch(`${APOD_URL}?${params}`);
      if (!response.ok) {
        throw new Error(`NASA API error: ${response.status}`);
      }
      data.push(...await response.json());
      totalPages = Number(response.headers.get('X-WP-TotalPages') || 1);
    }
    const items = data.map(normalizeApod)
      .sort((a, b) => b.date.localeCompare(a.date));
    renderGallery(items);
  } catch (error) {
    gallery.innerHTML = `
      <div class="placeholder">
        <div class="placeholder-icon">⚠️</div>
        <p>Unable to load images. Please try again later.</p>
      </div>
    `;
    console.error(error);
  }
}

function openModal({ image, video, title, date, explanation, type }) {
  modalTitle.textContent = title;
  modalDate.textContent = date;
  modalDescription.textContent = explanation;

  if (type === 'video') {
    modalImage.classList.add('hidden');
    modalVideo.classList.remove('hidden');
    modalLink.classList.remove('hidden');
    modalVideo.src = getEmbedUrl(video);
    modalLink.href = video;
    modalLink.textContent = 'Open video in a new tab';
  } else {
    modalVideo.classList.add('hidden');
    modalLink.classList.add('hidden');
    modalImage.classList.remove('hidden');
    modalImage.src = image;
    modalImage.alt = title;
    modalVideo.src = '';
  }

  modal.classList.remove('hidden');
  modal.setAttribute('aria-hidden', 'false');
}

function hideModal() {
  modal.classList.add('hidden');
  modal.setAttribute('aria-hidden', 'true');
  modalVideo.src = '';
}

function getEmbedUrl(url) {
  if (!url) {
    return '';
  }

  if (url.includes('youtube.com') || url.includes('youtu.be')) {
    const videoIdMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]+)/);
    return videoIdMatch ? `https://www.youtube.com/embed/${videoIdMatch[1]}` : url;
  }

  return url;
}

function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
