// --- SCRIPT UTAMA DASHBOARD & CMS LINTASARTA ---

let patrolReports = [];
let patrolRoutePoints = [];
let patrolMap = null;
let patrolMapLayer = null;
let patrolPdfArchives = [];
let patrolPdfArchivesByWeek = new Map();
let selectedPatrolView = null;
let publicPortfolioItems = [];
let selectedPublicPortfolioCategory = 'all';

document.addEventListener("DOMContentLoaded", function () {
    applyLoginState();
    switchPage('hero'); // Set default halaman awal ke Beranda

    if (document.getElementById('home-news-container')) {
        fetchNewsForHome();
    }
    if (document.getElementById('grid-news-body')) {
        fetchNewsForAdmin();
    }
    if (document.getElementById('public-news-container')) {
        fetchNewsForPublic();
    }
    if (
        document.getElementById('table-admins-body')
        && localStorage.getItem('isLoggedIn') === 'true'
        && ['admin', 'pimpinan'].includes((localStorage.getItem('userRole') || '').toLowerCase())
    ) {
        fetchAdminList(); // Memuat data staf asli dari database dengan nomor urut
    }
    if (document.getElementById('portfolio-grid')) {
        fetchPortfolioForPublic();
    }
    const portfolioSearch = document.getElementById('portfolio-search');
    if (portfolioSearch) portfolioSearch.addEventListener('input', renderPublicPortfolioGrid);
    const portfolioCategoryFilters = document.getElementById('portfolio-category-filters');
    if (portfolioCategoryFilters) {
        portfolioCategoryFilters.addEventListener('click', function (event) {
            if (!(event.target instanceof Element)) return;
            const filterButton = event.target.closest('[data-portfolio-category]');
            if (!filterButton || !portfolioCategoryFilters.contains(filterButton)) return;
            selectedPublicPortfolioCategory = filterButton.dataset.portfolioCategory;
            renderPublicPortfolioGrid();
        });
    }
    if (document.getElementById('grid-portfolio-admin')) {
        fetchPortfolioForAdmin();
    }
    ['patrol-search', 'patrol-technician', 'patrol-status', 'patrol-date-from', 'patrol-date-to'].forEach(id => {
        const filter = document.getElementById(id);
        if (filter) filter.addEventListener(id === 'patrol-search' ? 'input' : 'change', renderPatrolDashboard);
    });
    const patrolPrintButton = document.getElementById('patrol-print-button');
    if (patrolPrintButton) patrolPrintButton.addEventListener('click', printPatrolReports);
    const patrolStatusSummary = document.getElementById('patrol-status-summary');
    if (patrolStatusSummary) {
        patrolStatusSummary.addEventListener('click', function (event) {
            if (!(event.target instanceof Element)) return;
            const button = event.target.closest('[data-patrol-status-filter]');
            if (!button || !patrolStatusSummary.contains(button)) return;
            const statusFilter = button.dataset.patrolStatusFilter || '';
            const statusSelect = document.getElementById('patrol-status');
            statusSelect.value = statusFilter && statusSelect.value === statusFilter ? '' : statusFilter;
            renderPatrolDashboard();
        });
    }
    const patrolPdfWeekSelect = document.getElementById('patrol-pdf-week-select');
    if (patrolPdfWeekSelect) patrolPdfWeekSelect.addEventListener('change', renderSelectedPatrolPdfWeek);
    const patrolPdfSearch = document.getElementById('patrol-pdf-search');
    if (patrolPdfSearch) patrolPdfSearch.addEventListener('input', renderSelectedPatrolPdfWeek);
    const patrolPdfWeekList = document.getElementById('patrol-pdf-week-list');
    if (patrolPdfWeekList) {
        patrolPdfWeekList.addEventListener('click', function (event) {
            if (!(event.target instanceof Element)) return;
            const deleteButton = event.target.closest('[data-patrol-pdf-delete]');
            if (!deleteButton || !patrolPdfWeekList.contains(deleteButton)) return;
            deletePatrolPdfArchive(deleteButton.dataset.archiveId, deleteButton.dataset.filename, deleteButton);
        });
    }
});

// Mengatur visibilitas tombol telepon, panel admin, serta teks peran dinamis di sidebar
function applyLoginState() {
    const isLoggedIn = localStorage.getItem('isLoggedIn');
    const userRole = localStorage.getItem('userRole') || 'Pimpinan';
    const isAdmin = userRole.toLowerCase() === 'admin';
    const isLeader = userRole.toLowerCase() === 'pimpinan';
    const isTechnician = userRole.toLowerCase() === 'teknisi';
    const canViewContent = isAdmin || isLeader;
    const canManageAccounts = isAdmin || isLeader;
    const canViewPatrol = canManageAccounts || isTechnician;
    const userName = localStorage.getItem('userName') || 'Steve Aldrin';

    // Perbarui nama dan peran di bar atas header
    const nameEl = document.getElementById('logged-user-name');
    const roleEl = document.getElementById('logged-user-role');
    if (nameEl) nameEl.innerText = userName;
    if (roleEl) roleEl.innerText = `(${userRole})`;

    // Perbarui teks peran di Kotak Status Sistem (yang dilingkari hitam) secara dinamis
    const sidebarRoleEl = document.getElementById('sidebar-user-role');
    if (sidebarRoleEl) {
        sidebarRoleEl.innerText = userRole;
    }
    const roleDescriptionEl = document.getElementById('sidebar-role-description');
    if (roleDescriptionEl) {
        roleDescriptionEl.innerText = isAdmin
            ? 'Mengelola konten dan melihat monitoring serta arsip patroli.'
            : isLeader
                ? 'Menyetujui akun staf; melihat konten, monitoring, dan arsip patroli.'
                : 'Melihat laporan patroli milik akun ini.';
    }

    ['konten', 'portfolio'].forEach(tab => {
        const button = document.getElementById(`tab-btn-${tab}`);
        const section = document.getElementById(`admin-sec-${tab}`);
        const hasContentAccess = isLoggedIn === 'true' && canViewContent;
        if (button) button.classList.toggle('hidden', !hasContentAccess);
        if (section && !hasContentAccess) section.classList.add('hidden');
    });
    const usersButton = document.getElementById('tab-btn-users');
    const usersSection = document.getElementById('admin-sec-users');
    if (usersButton) usersButton.classList.toggle('hidden', isLoggedIn !== 'true' || !canManageAccounts);
    if (usersSection && (isLoggedIn !== 'true' || !canManageAccounts)) usersSection.classList.add('hidden');
    const patrolButton = document.getElementById('tab-btn-patroli');
    const patrolSection = document.getElementById('admin-sec-patroli');
    if (patrolButton) patrolButton.classList.toggle('hidden', isLoggedIn !== 'true' || !canViewPatrol);
    if (patrolSection && (isLoggedIn !== 'true' || !canViewPatrol)) patrolSection.classList.add('hidden');
    const newsHeading = document.getElementById('news-admin-heading');
    const newsDescription = document.getElementById('news-admin-description');
    const newsAddButton = document.getElementById('news-add-button');
    if (newsHeading) newsHeading.lastChild.textContent = isAdmin ? ' Manajemen Berita & Kegiatan' : ' Berita & Kegiatan';
    if (newsDescription) {
        newsDescription.textContent = isAdmin
            ? 'Tambah, ubah, atau hapus publikasi berita pada halaman portal'
            : 'Berita dan kegiatan yang telah dipublikasikan pada halaman portal.';
    }
    if (newsAddButton) newsAddButton.classList.toggle('hidden', !isAdmin);

    const portfolioHeading = document.getElementById('portfolio-admin-heading');
    const portfolioDescription = document.getElementById('portfolio-admin-description');
    const portfolioAddButton = document.getElementById('portfolio-add-button');
    if (portfolioHeading) portfolioHeading.lastChild.textContent = isAdmin ? ' Manajemen Portofolio Proyek' : ' Portofolio Proyek';
    if (portfolioDescription) {
        portfolioDescription.textContent = isAdmin
            ? 'Tambah, ubah, atau hapus daftar proyek strategis perusahaan'
            : 'Daftar proyek strategis perusahaan (tampilan baca-saja).';
    }
    if (portfolioAddButton) portfolioAddButton.classList.toggle('hidden', !isAdmin);
    const pdfArchive = document.getElementById('patrol-pdf-archive');
    if (pdfArchive) pdfArchive.classList.toggle('hidden', isLoggedIn !== 'true' || !canManageAccounts);
    const pdfUploadForm = document.getElementById('patrol-pdf-upload-form');
    if (pdfUploadForm) {
        pdfUploadForm.classList.toggle('hidden', isLoggedIn !== 'true' || !isAdmin);
        pdfUploadForm.classList.toggle('grid', isLoggedIn === 'true' && isAdmin);
    }
    selectedPatrolView = null;
    const patrolViewPicker = document.getElementById('patrol-view-picker');
    if (patrolViewPicker) {
        patrolViewPicker.classList.toggle('hidden', isLoggedIn !== 'true' || !canManageAccounts || isTechnician);
        patrolViewPicker.classList.toggle('grid', isLoggedIn === 'true' && canManageAccounts && !isTechnician);
    }
    const patrolDashboard = document.getElementById('patrol-dashboard-content');
    if (patrolDashboard) patrolDashboard.classList.add('hidden');
    if (pdfArchive) pdfArchive.classList.add('hidden');
    const patrolRefresh = document.getElementById('patrol-data-refresh');
    if (patrolRefresh) {
        patrolRefresh.classList.add('hidden');
        patrolRefresh.classList.remove('flex');
    }
    const patrolViewBack = document.getElementById('patrol-view-back');
    if (patrolViewBack) patrolViewBack.classList.add('hidden');
    const patrolHeadingLabel = document.getElementById('patrol-heading-label');
    if (patrolHeadingLabel) patrolHeadingLabel.textContent = isTechnician
        ? 'Monitoring Patroli Lapangan'
        : 'Monitoring dan Arsip Patroli';
    const patrolTabLabel = document.getElementById('tab-btn-patroli-label');
    if (patrolTabLabel) patrolTabLabel.textContent = isTechnician
        ? 'Monitoring Patroli'
        : 'Monitoring & Arsip';
    const patrolHeadingIcon = document.getElementById('patrol-heading-icon');
    if (patrolHeadingIcon) {
        patrolHeadingIcon.className = 'ph ph-map-trifold mr-2 text-brand-blue';
    }
    const patrolHeadingDescription = document.getElementById('patrol-heading-description');
    if (patrolHeadingDescription) {
        patrolHeadingDescription.textContent = isTechnician
            ? 'Data patroli milik akun ini bersifat baca-saja.'
            : isLeader
                ? 'Lihat seluruh laporan patroli, lokasi, dan arsip PDF. Data sumber bersifat baca-saja.'
                : 'Lihat monitoring patroli dan kelola arsip PDF laporan.';
    }
    const patrolMessage = document.getElementById('patrol-message');
    if (patrolMessage) patrolMessage.classList.add('hidden');
    const userInfoBar = document.getElementById('user-info-bar');
    const phoneContactBtn = document.getElementById('phone-contact-btn');

    if (isLoggedIn === 'true') {
        if (userInfoBar) {
            userInfoBar.classList.remove('hidden');
            userInfoBar.classList.add('flex');
        }
        if (phoneContactBtn) {
            phoneContactBtn.classList.add('hidden');
            phoneContactBtn.classList.remove('flex');
        }
    } else {
        if (userInfoBar) {
            userInfoBar.classList.add('hidden');
            userInfoBar.classList.remove('flex');
        }
        if (phoneContactBtn) {
            phoneContactBtn.classList.remove('hidden');
            phoneContactBtn.classList.add('flex');
        }
    }
}

function toggleMobileNav() {
    const mobileNav = document.getElementById('mobile-nav');
    const toggleButton = document.getElementById('mobile-nav-toggle');
    if (!mobileNav || !toggleButton) return;

    const isOpening = mobileNav.classList.contains('hidden');
    mobileNav.classList.toggle('hidden', !isOpening);
    toggleButton.setAttribute('aria-expanded', String(isOpening));
    toggleButton.setAttribute('aria-label', isOpening ? 'Tutup navigasi' : 'Buka navigasi');
}

function closeMobileNav() {
    const mobileNav = document.getElementById('mobile-nav');
    const toggleButton = document.getElementById('mobile-nav-toggle');
    if (!mobileNav || !toggleButton) return;

    mobileNav.classList.add('hidden');
    toggleButton.setAttribute('aria-expanded', 'false');
    toggleButton.setAttribute('aria-label', 'Buka navigasi');
}

// Fungsi Berpindah Antar Halaman Spesifik dengan Animasi Slide-Up Setengah
function switchPage(pageId) {
    closeMobileNav();
    const pages = ['hero', 'tentang', 'layanan', 'portofolio', 'berita'];
    
    pages.forEach(p => {
        const pageEl = document.getElementById(`page-${p}`);
        const navEl = document.getElementById(`nav-${p}`);
        
        if (pageEl) {
            if (p === pageId) {
                pageEl.classList.remove('hidden');
                pageEl.classList.remove('animate-slide-up');
                void pageEl.offsetWidth; // Trigger reflow
                pageEl.classList.add('animate-slide-up');
            } else {
                pageEl.classList.add('hidden');
                pageEl.classList.remove('animate-slide-up');
            }
        }
        
        if (navEl) {
            if (p === pageId) {
                navEl.classList.add('text-brand-blue', 'border-b-2', 'border-brand-blue', 'pb-1');
                navEl.classList.remove('text-slate-700');
            } else {
                navEl.classList.remove('text-brand-blue', 'border-b-2', 'border-brand-blue', 'pb-1');
                navEl.classList.add('text-slate-700');
            }
        }
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Fungsi Navigasi View Utama (Client vs Admin)
function switchView(viewName) {
    closeMobileNav();
    if (viewName === 'admin' && localStorage.getItem('isLoggedIn') !== 'true') {
        openLoginModal();
        return;
    }
    applyLoginState();

    const viewClient = document.getElementById('view-client');
    const viewAdmin = document.getElementById('view-admin');

    if (viewName === 'admin') {
        if (viewClient) viewClient.classList.add('hidden');
        if (viewAdmin) viewAdmin.classList.remove('hidden');
        
        const navPages = ['hero', 'tentang', 'layanan', 'portofolio', 'berita'];
        navPages.forEach(p => {
            const navEl = document.getElementById(`nav-${p}`);
            if (navEl) {
                navEl.classList.remove('text-brand-blue', 'border-b-2', 'border-brand-blue', 'pb-1');
                navEl.classList.add('text-slate-700');
            }
        });

        const role = (localStorage.getItem('userRole') || '').toLowerCase();
        switchAdminTab(['teknisi', 'pimpinan'].includes(role) ? 'patroli' : 'konten');
    } else {
        if (viewClient) viewClient.classList.remove('hidden');
        if (viewAdmin) viewAdmin.classList.add('hidden');
        switchPage('hero');
        fetchNewsForPublic();
        fetchPortfolioForPublic();
        fetchNewsForHome();
    }
}

// Fungsi Navigasi Tab di dalam Dashboard Admin
function switchAdminTab(tabName) {
    const tabs = ['konten', 'portfolio', 'users', 'patroli'];
    const userRole = (localStorage.getItem('userRole') || '').toLowerCase();
    const isAdmin = userRole === 'admin';
    const isTechnician = userRole === 'teknisi';
    const canViewContent = isAdmin || userRole === 'pimpinan';
    const allowedTabs = isTechnician ? ['patroli'] : canViewContent ? tabs : ['users', 'patroli'];
    if (!allowedTabs.includes(tabName)) {
        tabName = isTechnician ? 'patroli' : isAdmin || canViewContent ? 'konten' : 'users';
    }

    tabs.forEach(t => {
        const sec = document.getElementById(`admin-sec-${t}`);
        const btn = document.getElementById(`tab-btn-${t}`);
        if (sec) sec.classList.add('hidden');
        if (btn) {
            btn.classList.remove('bg-blue-50', 'text-brand-blue', 'shadow-sm');
            btn.classList.add('text-slate-600', 'hover:bg-slate-50');
        }
    });

    const activeSec = document.getElementById(`admin-sec-${tabName}`);
    const activeBtn = document.getElementById(`tab-btn-${tabName}`);
    if (activeSec) activeSec.classList.remove('hidden');
    if (activeBtn) {
        activeBtn.classList.add('bg-blue-50', 'text-brand-blue', 'shadow-sm');
        activeBtn.classList.remove('text-slate-600', 'hover:bg-slate-50');
    }

    if (tabName === 'konten') fetchNewsForAdmin();
    else if (tabName === 'portfolio') fetchPortfolioForAdmin();
    else if (tabName === 'users') fetchAdminList();
    else if (tabName === 'patroli') {
        if (userRole === 'teknisi') {
            selectPatrolView('monitoring');
        } else if (['admin', 'pimpinan'].includes(userRole)) {
            showPatrolViewPicker();
        }
    }
}

function showPatrolViewPicker() {
    const userRole = (localStorage.getItem('userRole') || '').toLowerCase();
    if (userRole === 'teknisi') {
        selectPatrolView('monitoring');
        return;
    }
    if (!['admin', 'pimpinan'].includes(userRole)) return;

    selectedPatrolView = null;
    document.getElementById('patrol-view-picker').classList.remove('hidden');
    document.getElementById('patrol-view-picker').classList.add('grid');
    document.getElementById('patrol-dashboard-content').classList.add('hidden');
    document.getElementById('patrol-pdf-archive').classList.add('hidden');
    document.getElementById('patrol-message').classList.add('hidden');
    document.getElementById('patrol-data-refresh').classList.add('hidden');
    document.getElementById('patrol-data-refresh').classList.remove('flex');
    document.getElementById('patrol-view-back').classList.add('hidden');
    document.getElementById('patrol-heading-label').textContent = 'Monitoring dan Arsip Patroli';
    document.getElementById('patrol-heading-description').textContent = 'Pilih bagian yang ingin dibuka.';
    document.getElementById('patrol-heading-icon').className = 'ph ph-map-trifold mr-2 text-brand-blue';
}

function selectPatrolView(view) {
    const userRole = (localStorage.getItem('userRole') || '').toLowerCase();
    const isManager = ['admin', 'pimpinan'].includes(userRole);
    if (!['admin', 'pimpinan', 'teknisi'].includes(userRole)) return;
    if (!['monitoring', 'archive'].includes(view) || (view === 'archive' && !isManager)) return;

    selectedPatrolView = view;
    document.getElementById('patrol-view-picker').classList.add('hidden');
    document.getElementById('patrol-view-picker').classList.remove('grid');
    document.getElementById('patrol-dashboard-content').classList.toggle('hidden', view !== 'monitoring');
    document.getElementById('patrol-pdf-archive').classList.toggle('hidden', view !== 'archive');
    document.getElementById('patrol-message').classList.add('hidden');
    document.getElementById('patrol-data-refresh').classList.remove('hidden');
    document.getElementById('patrol-data-refresh').classList.add('flex');
    document.getElementById('patrol-view-back').classList.toggle('hidden', !isManager);
    document.getElementById('patrol-heading-label').textContent = view === 'monitoring'
        ? 'Monitoring Patroli Lapangan'
        : 'Arsip Laporan Patroli';
    document.getElementById('patrol-heading-description').textContent = view === 'monitoring'
        ? (userRole === 'teknisi' ? 'Data patroli milik akun ini bersifat baca-saja.' : 'Lihat ringkasan dan lokasi laporan patroli. Data sumber bersifat baca-saja.')
        : 'Laporan PDF dikelompokkan berdasarkan minggu unggah.';
    document.getElementById('patrol-heading-icon').className = view === 'monitoring'
        ? 'ph ph-map-trifold mr-2 text-brand-blue'
        : 'ph ph-file-pdf mr-2 text-brand-blue';

    if (view === 'monitoring') {
        fetchPatrolData();
        window.setTimeout(() => {
            if (patrolMap) patrolMap.invalidateSize();
        }, 100);
    } else {
        fetchPatrolPdfArchives();
    }
}

function refreshPatrolSection() {
    if (selectedPatrolView === 'monitoring') return fetchPatrolData();
    if (selectedPatrolView === 'archive') return fetchPatrolPdfArchives();
}

// Helper untuk memastikan path gambar valid dan tidak rusak
function getValidImageUrl(url) {
    if (!url) return 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=600&q=80';
    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('uploads/')) {
        return url;
    }
    return 'uploads/' + url;
}

// --- FUNGSI BERITA TERBARU DI BERANDA ---
async function fetchNewsForHome() {
    const container = document.getElementById('home-news-container');
    if (!container) return;

    try {
        const response = await fetch('api/get_news.php');
        const result = await response.json();
        
        if (result.success && result.data && result.data.length > 0) {
            container.innerHTML = '';
            const latestNews = result.data.slice(0, 6);

            latestNews.forEach(item => {
                const card = document.createElement('div');
                card.className = 'group flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-xl';
                const imgSrc = getValidImageUrl(item.image_url);

                card.innerHTML = `
                    <div>
                        <div class="relative m-3 h-52 overflow-hidden rounded-2xl bg-slate-100 shadow-inner">
                            <img src="${imgSrc}" class="h-full w-full object-cover transition duration-700 group-hover:scale-105" alt="${item.title}" loading="lazy" onerror="this.src='https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=600&q=80'">
                            <span class="absolute top-3 right-3 px-3 py-1 bg-slate-900/85 backdrop-blur-md text-white rounded-full text-[10px] font-bold shadow">
                                ${item.category}
                            </span>
                        </div>
                        <div class="p-6 space-y-3">
                            <div class="flex items-center space-x-3 text-[11px] text-slate-400 font-medium">
                                <span class="flex items-center"><i class="ph ph-calendar text-sm mr-1"></i> ${new Date(item.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                            </div>
                            <h4 class="font-bold text-slate-900 text-base leading-snug line-clamp-2" title="${item.title}">${item.title}</h4>
                            <p class="text-xs text-slate-500 leading-relaxed line-clamp-3">${item.summary}</p>
                        </div>
                    </div>
                    <div class="px-6 pb-6 pt-2 border-t border-slate-100 mt-2">
                        <button onclick='openReadNewsModal(${JSON.stringify(item)})' class="text-xs font-bold text-brand-blue flex items-center hover:underline focus:outline-none">
                            Baca Selengkapnya <i class="ph ph-arrow-right ml-1 font-bold"></i>
                        </button>
                    </div>
                `;
                container.appendChild(card);
            });
        } else {
            container.innerHTML = `<div class="text-center py-10 text-slate-400 col-span-full bg-white rounded-3xl border border-slate-200 p-8 shadow-sm">Belum ada data berita.</div>`;
        }
    } catch (error) {
        console.error('Gagal memuat berita beranda:', error);
        container.innerHTML = `<div class="text-center py-10 text-red-500 col-span-full bg-white rounded-3xl border border-slate-200 p-8 shadow-sm">Gagal terhubung ke database.</div>`;
    }
}

function renderHomePortfolio(items) {
    const container = document.getElementById('home-portfolio-container');
    if (!container) return;

    container.innerHTML = '';
    items.slice(0, 3).forEach(item => {
        const card = document.createElement('article');
        card.className = 'group overflow-hidden rounded-3xl border border-slate-200/80 bg-slate-50 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl';

        const imageFrame = document.createElement('div');
        imageFrame.className = 'relative m-3 h-52 overflow-hidden rounded-2xl bg-slate-200';

        const image = document.createElement('img');
        image.src = getValidImageUrl(item.image_url);
        image.alt = item.title || 'Foto proyek Lintasarta';
        image.loading = 'lazy';
        image.className = 'h-full w-full object-cover transition duration-500 group-hover:scale-105';
        image.onerror = () => {
            image.onerror = null;
            image.src = 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=600&q=80';
        };
        imageFrame.appendChild(image);

        const category = document.createElement('span');
        category.className = 'absolute right-3 top-3 rounded-full bg-slate-900/85 px-3 py-1 text-[10px] font-bold text-white shadow backdrop-blur-md';
        category.textContent = item.category || 'Proyek';
        imageFrame.appendChild(category);

        const content = document.createElement('div');
        content.className = 'space-y-3 px-5 pb-5 pt-2';

        const title = document.createElement('h3');
        title.className = 'text-base font-extrabold leading-snug text-slate-900';
        title.textContent = item.title || 'Proyek Lintasarta';

        const summary = document.createElement('p');
        summary.className = 'line-clamp-3 text-xs leading-relaxed text-slate-600';
        summary.textContent = item.summary || '';

        const location = document.createElement('p');
        location.className = 'flex items-center border-t border-slate-200 pt-3 text-xs font-medium text-slate-500';
        const locationIcon = document.createElement('i');
        locationIcon.className = 'ph ph-map-pin mr-1';
        location.append(locationIcon, document.createTextNode(item.location || 'Kalimantan Timur'));

        content.append(title, summary, location);
        card.append(imageFrame, content);
        container.appendChild(card);
    });

    if (items.length === 0) {
        container.innerHTML = '<div class="col-span-full rounded-3xl border border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-500">Belum ada proyek portofolio yang dipublikasikan.</div>';
    }
}

// --- FUNGSI PORTOFOLIO PUBLIK ---
async function fetchPortfolioForPublic() {
    const container = document.getElementById('portfolio-grid');
    const homeContainer = document.getElementById('home-portfolio-container');
    if (!container && !homeContainer) return;

    if (container) {
        container.innerHTML = `<div class="text-center py-10 text-slate-400 col-span-full">Memuat data portofolio...</div>`;
    }

    try {
        const response = await fetch('api/get_portfolio.php');
        const result = await response.json();
        if (!response.ok || !result.success || !Array.isArray(result.data)) {
            throw new Error(result.message || 'Data portofolio belum dapat dimuat.');
        }

        publicPortfolioItems = result.data;
        if (container) renderPublicPortfolioGrid();
        renderHomePortfolio(publicPortfolioItems);
    } catch (error) {
        console.error('Gagal memuat portofolio publik:', error);
        if (container) {
            container.innerHTML = `<div class="text-center py-10 text-red-500 col-span-full bg-white rounded-3xl border border-slate-200 p-8 shadow-sm">Gagal terhubung ke server database.</div>`;
            const resultCount = document.getElementById('portfolio-results-count');
            if (resultCount) resultCount.textContent = error.message || 'Proyek belum dapat dimuat.';
        }
        if (homeContainer) {
            homeContainer.innerHTML = '<div class="col-span-full rounded-3xl border border-red-200 bg-red-50 p-8 text-center text-sm text-red-600">Portofolio belum dapat dimuat. Silakan coba beberapa saat lagi.</div>';
        }
    }
}

function renderPublicPortfolioGrid() {
    const container = document.getElementById('portfolio-grid');
    if (!container) return;

    const search = document.getElementById('portfolio-search');
    const filters = document.getElementById('portfolio-category-filters');
    const query = (search?.value || '').trim().toLocaleLowerCase('id-ID');
    const categories = new Map();
    publicPortfolioItems.forEach(item => {
        const category = String(item.category || 'Proyek').trim() || 'Proyek';
        const categoryKey = category.toLocaleLowerCase('id-ID');
        if (!categories.has(categoryKey)) categories.set(categoryKey, category);
    });
    if (!categories.has(selectedPublicPortfolioCategory)) selectedPublicPortfolioCategory = 'all';

    filters.innerHTML = '';
    const filterOptions = [['all', 'Semua proyek'], ...categories.entries()];
    filterOptions.forEach(([categoryKey, categoryName]) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.portfolioCategory = categoryKey;
        button.setAttribute('aria-pressed', String(selectedPublicPortfolioCategory === categoryKey));
        button.className = selectedPublicPortfolioCategory === categoryKey
            ? 'rounded-full border border-brand-blue bg-brand-blue px-4 py-2 text-xs font-bold text-white shadow-sm'
            : 'rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:border-blue-300 hover:text-brand-blue';
        button.textContent = categoryName;
        filters.appendChild(button);
    });

    const filteredItems = publicPortfolioItems.filter(item => {
        const category = String(item.category || 'Proyek').trim().toLocaleLowerCase('id-ID');
        if (selectedPublicPortfolioCategory !== 'all' && category !== selectedPublicPortfolioCategory) return false;
        const searchableText = [
            item.title,
            item.summary,
            item.category,
            item.location
        ].map(value => String(value || '')).join(' ').toLocaleLowerCase('id-ID');
        return searchableText.includes(query);
    });

    const resultCount = document.getElementById('portfolio-results-count');
    resultCount.textContent = `Menampilkan ${filteredItems.length} dari ${publicPortfolioItems.length} proyek.`;
    container.innerHTML = '';
    if (!filteredItems.length) {
        const emptyState = document.createElement('div');
        emptyState.className = 'col-span-full rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center';
        const emptyIcon = document.createElement('i');
        emptyIcon.className = 'ph ph-magnifying-glass text-3xl text-slate-300';
        const emptyText = document.createElement('p');
        emptyText.className = 'mt-3 text-sm font-semibold text-slate-600';
        emptyText.textContent = publicPortfolioItems.length
            ? 'Tidak ada proyek yang cocok dengan pencarian atau kategori ini.'
            : 'Belum ada proyek portofolio yang dipublikasikan.';
        emptyState.append(emptyIcon, emptyText);
        container.appendChild(emptyState);
        return;
    }

    filteredItems.forEach(item => {
        const titleText = String(item.title || 'Proyek Lintasarta');
        const categoryText = String(item.category || 'Proyek');
        const locationText = String(item.location || 'Kalimantan Timur');
        const card = document.createElement('article');
        card.className = 'group overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-xl';

        const imageFrame = document.createElement('div');
        imageFrame.className = 'relative h-56 overflow-hidden bg-slate-100';
        const image = document.createElement('img');
        image.src = getValidImageUrl(item.image_url);
        image.alt = titleText;
        image.loading = 'lazy';
        image.className = 'h-full w-full object-cover transition duration-700 group-hover:scale-105';
        image.onerror = () => {
            image.onerror = null;
            image.src = 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=800&q=80';
        };
        const imageOverlay = document.createElement('div');
        imageOverlay.className = 'absolute inset-0 bg-gradient-to-t from-slate-950/45 via-transparent to-transparent';
        const categoryBadge = document.createElement('span');
        categoryBadge.className = 'absolute right-4 top-4 rounded-full border border-white/20 bg-slate-900/80 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-white shadow backdrop-blur';
        categoryBadge.textContent = categoryText;
        imageFrame.append(image, imageOverlay, categoryBadge);

        const content = document.createElement('div');
        content.className = 'space-y-4 p-5 md:p-6';
        const location = document.createElement('p');
        location.className = 'flex items-center gap-1.5 text-[11px] font-semibold text-brand-blue';
        const locationIcon = document.createElement('i');
        locationIcon.className = 'ph ph-map-pin text-sm';
        location.append(locationIcon, document.createTextNode(locationText));
        const title = document.createElement('h3');
        title.className = 'text-lg font-extrabold leading-snug text-slate-900';
        title.textContent = titleText;
        const summary = document.createElement('p');
        summary.className = 'line-clamp-4 min-h-[5.5rem] text-xs leading-relaxed text-slate-600 md:text-sm';
        summary.textContent = String(item.summary || 'Dokumentasi proyek Lintasarta Samarinda.');
        const cardFooter = document.createElement('div');
        cardFooter.className = 'flex items-center justify-between border-t border-slate-100 pt-4 text-[10px] font-semibold uppercase tracking-wider text-slate-400';
        const footerLabel = document.createElement('span');
        footerLabel.textContent = 'Portofolio Lintasarta';
        const footerIcon = document.createElement('i');
        footerIcon.className = 'ph ph-arrow-up-right text-base text-brand-blue transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5';
        cardFooter.append(footerLabel, footerIcon);
        content.append(location, title, summary, cardFooter);
        card.append(imageFrame, content);
        container.appendChild(card);
    });
}

// --- FUNGSI PORTOFOLIO ADMIN ---
async function fetchPortfolioForAdmin() {
    const container = document.getElementById('grid-portfolio-admin');
    if (!container) return;

    const canManageContent = (localStorage.getItem('userRole') || '').toLowerCase() === 'admin';
    container.className = 'grid md:grid-cols-2 lg:grid-cols-3 gap-6 max-h-[600px] overflow-y-auto pr-2';
    container.innerHTML = `<div class="bg-white p-8 rounded-3xl border border-slate-200 text-center text-slate-400 col-span-full shadow-sm">Memuat data portofolio...</div>`;

    try {
        const response = await fetch('api/get_portfolio.php');
        const result = await response.json();
        
        if (result.success && result.data && result.data.length > 0) {
            container.innerHTML = '';
            result.data.forEach(item => {
                const card = document.createElement('div');
                card.className = 'bg-white rounded-3xl overflow-hidden border border-slate-200 shadow-sm hover:shadow-xl transition flex flex-col justify-between';
                const imgSrc = getValidImageUrl(item.image_url);

                card.innerHTML = `
                    <div>
                        <div class="relative m-3 rounded-2xl overflow-hidden h-40 bg-slate-100">
                            <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(item.title)}" class="w-full h-full object-cover" onerror="this.src='https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=600&q=80'">
                            <span class="absolute top-2 right-2 px-2 py-0.5 bg-slate-900/80 text-white rounded-md text-[10px] font-bold">${escapeHtml(item.category)}</span>
                        </div>
                        <div class="p-4 space-y-1.5">
                            <span class="text-[10px] text-slate-400"><i class="ph ph-map-pin mr-1"></i> ${escapeHtml(item.location)}</span>
                            <h4 class="font-bold text-slate-900 text-xs">${escapeHtml(item.title)}</h4>
                            <p class="text-[11px] text-slate-500 ${canManageContent ? 'line-clamp-2' : ''}">${escapeHtml(item.summary)}</p>
                        </div>
                    </div>
                `;
                if (canManageContent) {
                    const actions = document.createElement('div');
                    actions.className = 'p-4 pt-2 border-t border-slate-100 flex items-center justify-end space-x-2';

                    const editButton = document.createElement('button');
                    editButton.className = 'px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition';
                    editButton.textContent = 'Edit';
                    editButton.addEventListener('click', () => openPortfolioModal(item));

                    const deleteButton = document.createElement('button');
                    deleteButton.className = 'px-3.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 font-bold rounded-xl text-xs transition';
                    deleteButton.textContent = 'Hapus';
                    deleteButton.addEventListener('click', () => deletePortfolio(item.id, item.title));

                    actions.append(editButton, deleteButton);
                    card.appendChild(actions);
                }
                container.appendChild(card);
            });
        } else {
            container.innerHTML = `<div class="bg-white p-8 rounded-3xl border border-slate-200 text-center text-slate-400 col-span-full shadow-sm">Belum ada proyek portofolio.</div>`;
        }
    } catch (error) {
        console.error('Gagal memuat portofolio admin:', error);
        container.innerHTML = `<div class="bg-white p-8 rounded-3xl border border-slate-200 text-center text-red-500 col-span-full shadow-sm">Gagal terhubung ke server database.</div>`;
    }
}

function openPortfolioModal(item = null) {
    const modal = document.getElementById('modal-portfolio');
    const titleEl = document.getElementById('portfolio-modal-title');
    if (!modal) return;

    modal.classList.remove('hidden');
    if (item && item.id) {
        if (titleEl) titleEl.innerText = 'Edit Proyek Portofolio';
        document.getElementById('portfolio-id').value = item.id;
        document.getElementById('portfolio-title').value = item.title;
        document.getElementById('portfolio-category').value = item.category;
        document.getElementById('portfolio-location').value = item.location;
        document.getElementById('portfolio-summary').value = item.summary;
        document.getElementById('portfolio-old-image').value = item.image_url;
    } else {
        if (titleEl) titleEl.innerText = 'Tambah Proyek Baru';
        document.getElementById('form-portfolio').reset();
        document.getElementById('portfolio-id').value = '';
        document.getElementById('portfolio-old-image').value = '';
    }
}

function closePortfolioModal() {
    const modal = document.getElementById('modal-portfolio');
    if (modal) modal.classList.add('hidden');
}

async function handlePortfolioSubmit(event) {
    event.preventDefault();
    const formData = new FormData();
    formData.append('id', document.getElementById('portfolio-id').value);
    formData.append('title', document.getElementById('portfolio-title').value);
    formData.append('category', document.getElementById('portfolio-category').value);
    formData.append('location', document.getElementById('portfolio-location').value);
    formData.append('summary', document.getElementById('portfolio-summary').value);
    formData.append('old_image', document.getElementById('portfolio-old-image').value);
    
    const imageFile = document.getElementById('portfolio-image-file').files[0];
    if (imageFile) {
        formData.append('image_file', imageFile);
    }

    try {
        const response = await fetch('api/save_portfolio.php', { method: 'POST', body: formData });
        const result = await response.json();
        if (result.success) {
            alert(result.message);
            closePortfolioModal();
            fetchPortfolioForAdmin();
            fetchPortfolioForPublic();
        } else {
            alert('Gagal: ' + result.message);
        }
    } catch (error) {
        console.error('Error:', error);
        alert('Terjadi kesalahan koneksi.');
    }
}

async function deletePortfolio(id, title) {
    if (confirm(`Apakah Anda yakin ingin menghapus proyek "${title}"?`)) {
        try {
            const response = await fetch('api/delete_portfolio.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: 'id=' + id
            });
            const result = await response.json();
            if (result.success) {
                alert('Proyek berhasil dihapus!');
                fetchPortfolioForAdmin();
                fetchPortfolioForPublic();
            } else {
                alert('Gagal menghapus proyek: ' + result.message);
            }
        } catch (error) {
            console.error('Error:', error);
            alert('Terjadi kesalahan koneksi.');
        }
    }
}

// --- FUNGSI BERITA PUBLIK ---
async function fetchNewsForPublic() {
    const container = document.getElementById('public-news-container');
    if (!container) return;

    container.innerHTML = `<div class="text-center py-10 text-slate-400 col-span-full">Memuat berita dari database...</div>`;

    try {
        const response = await fetch('api/get_news.php');
        const result = await response.json();
        
        if (result.success && result.data && result.data.length > 0) {
            container.innerHTML = '';
            container.className = 'grid md:grid-cols-2 lg:grid-cols-3 gap-6';

            result.data.forEach(item => {
                const card = document.createElement('div');
                card.className = 'group flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-xl';
                const imgSrc = getValidImageUrl(item.image_url);

                card.innerHTML = `
                    <div>
                        <div class="relative m-3 h-52 overflow-hidden rounded-2xl bg-slate-100 shadow-inner">
                            <img src="${imgSrc}" class="h-full w-full object-cover transition duration-700 group-hover:scale-105" alt="${item.title}" loading="lazy" onerror="this.src='https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=600&q=80'">
                            <span class="absolute top-3 right-3 px-3 py-1 bg-slate-900/85 backdrop-blur-md text-white rounded-full text-[10px] font-bold shadow">
                                ${item.category}
                            </span>
                        </div>
                        <div class="p-6 space-y-3">
                            <div class="flex items-center space-x-3 text-[11px] text-slate-400 font-medium">
                                <span class="flex items-center"><i class="ph ph-calendar text-sm mr-1"></i> ${new Date(item.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                            </div>
                            <h4 class="font-bold text-slate-900 text-base leading-snug line-clamp-2" title="${item.title}">${item.title}</h4>
                            <p class="text-xs text-slate-500 leading-relaxed line-clamp-3">${item.summary}</p>
                        </div>
                    </div>
                    <div class="px-6 pb-6 pt-2 border-t border-slate-100 mt-2">
                        <button onclick='openReadNewsModal(${JSON.stringify(item)})' class="text-xs font-bold text-brand-blue flex items-center hover:underline focus:outline-none">
                            Baca Selengkapnya <i class="ph ph-arrow-right ml-1 font-bold"></i>
                        </button>
                    </div>
                `;
                container.appendChild(card);
            });
        } else {
            container.innerHTML = `<div class="text-center py-10 text-slate-400 col-span-full bg-white rounded-3xl border border-slate-200 p-8 shadow-sm">Belum ada data berita di database.</div>`;
        }
    } catch (error) {
        console.error('Gagal memuat berita publik:', error);
        container.innerHTML = `<div class="text-center py-10 text-red-500 col-span-full bg-white rounded-3xl border border-slate-200 p-8 shadow-sm">Gagal terhubung ke server database.</div>`;
    }
}

function openReadNewsModal(item) {
    const modal = document.getElementById('modal-read-news');
    if (!modal) return;

    document.getElementById('read-news-title').innerText = item.title;
    document.getElementById('read-news-category').innerText = item.category;
    document.getElementById('read-news-date').innerText = new Date(item.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
    document.getElementById('read-news-image').src = getValidImageUrl(item.image_url);
    document.getElementById('read-news-summary').innerText = item.summary;
    document.getElementById('read-news-content').innerText = "Informasi lebih lanjut mengenai kegiatan ini dikoordinasikan langsung oleh tim operasional PT Aplikanusa Lintasarta Cabang Samarinda guna memastikan standar mutu layanan infrastruktur telekomunikasi tetap optimal.";

    modal.classList.remove('hidden');
}

function closeReadNewsModal() {
    const modal = document.getElementById('modal-read-news');
    if (modal) modal.classList.add('hidden');
}

// --- FUNGSI BERITA ADMIN ---
async function fetchNewsForAdmin() {
    const container = document.getElementById('grid-news-body');
    if (!container) return;

    const canManageContent = (localStorage.getItem('userRole') || '').toLowerCase() === 'admin';
    container.className = 'grid md:grid-cols-2 lg:grid-cols-3 gap-6 max-h-[600px] overflow-y-auto pr-2';
    container.innerHTML = `<div class="bg-white p-8 rounded-3xl border border-slate-200 text-center text-slate-400 col-span-full shadow-sm">Memuat data berita dari database...</div>`;

    try {
        const response = await fetch('api/get_news.php');
        const result = await response.json();
        
        if (result.success && result.data && result.data.length > 0) {
            container.innerHTML = '';
            
            result.data.forEach(item => {
                const card = document.createElement('div');
                card.className = 'bg-white rounded-3xl overflow-hidden border border-slate-200 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between';
                const imgSrc = getValidImageUrl(item.image_url);

                const innerDiv = document.createElement('div');
                const imgWrapper = document.createElement('div');
                imgWrapper.className = 'relative m-3 rounded-2xl overflow-hidden bg-slate-100';
                
                const img = document.createElement('img');
                img.src = imgSrc;
                img.className = 'w-full h-48 object-cover';
                img.alt = item.title;
                img.onerror = function() { this.src = 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=600&q=80'; };
                imgWrapper.appendChild(img);

                const badgePub = document.createElement('span');
                badgePub.className = 'absolute top-3 left-3 px-3 py-1 bg-emerald-600/95 backdrop-blur-md text-white rounded-full text-[10px] font-bold shadow flex items-center';
                badgePub.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-white animate-pulse mr-1.5"></span> Published`;
                imgWrapper.appendChild(badgePub);

                const badgeCat = document.createElement('span');
                badgeCat.className = 'absolute top-3 right-3 px-3 py-1 bg-slate-900/85 backdrop-blur-md text-white rounded-full text-[10px] font-bold shadow';
                badgeCat.textContent = item.category;
                imgWrapper.appendChild(badgeCat);

                innerDiv.appendChild(imgWrapper);

                const contentDiv = document.createElement('div');
                contentDiv.className = 'p-6 space-y-3';

                const metaDiv = document.createElement('div');
                metaDiv.className = 'flex items-center space-x-3 text-[11px] text-slate-400 font-medium';
                
                const dateSpan = document.createElement('span');
                dateSpan.className = 'flex items-center';
                dateSpan.innerHTML = `<i class="ph ph-calendar text-sm mr-1"></i> ${new Date(item.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}`;
                metaDiv.appendChild(dateSpan);
                contentDiv.appendChild(metaDiv);

                const titleH4 = document.createElement('h4');
                titleH4.className = 'font-bold text-slate-900 text-base leading-snug line-clamp-2';
                titleH4.textContent = item.title;
                contentDiv.appendChild(titleH4);

                const summaryP = document.createElement('p');
                summaryP.className = 'text-xs text-slate-500 leading-relaxed line-clamp-3';
                summaryP.textContent = item.summary;
                contentDiv.appendChild(summaryP);

                innerDiv.appendChild(contentDiv);
                card.appendChild(innerDiv);

                const actionDiv = document.createElement('div');
                actionDiv.className = 'px-6 pb-6 pt-2 flex items-center justify-between border-t border-slate-100 mt-2';

                if (canManageContent) {
                    const btnEdit = document.createElement('button');
                    btnEdit.className = 'px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs flex items-center transition';
                    btnEdit.innerHTML = `<i class="ph ph-pencil-simple text-sm mr-1.5 font-bold"></i> Edit`;
                    btnEdit.addEventListener('click', () => openNewsModal(item));
                    actionDiv.appendChild(btnEdit);

                    const btnDelete = document.createElement('button');
                    btnDelete.className = 'px-3.5 py-2 bg-red-50 hover:bg-red-100 text-red-600 font-bold rounded-xl text-xs flex items-center transition';
                    btnDelete.innerHTML = `<i class="ph ph-trash text-sm mr-1.5 font-bold"></i> Hapus`;
                    btnDelete.addEventListener('click', () => deleteNews(item.id, item.title));
                    actionDiv.appendChild(btnDelete);
                } else {
                    const btnRead = document.createElement('button');
                    btnRead.className = 'text-xs font-bold text-brand-blue flex items-center hover:underline focus:outline-none';
                    btnRead.innerHTML = 'Baca selengkapnya <i class="ph ph-arrow-right ml-1 font-bold"></i>';
                    btnRead.addEventListener('click', () => openReadNewsModal(item));
                    actionDiv.appendChild(btnRead);
                }

                card.appendChild(actionDiv);
                container.appendChild(card);
            });
        } else {
            container.innerHTML = `<div class="bg-white p-8 rounded-3xl border border-slate-200 text-center text-slate-400 col-span-full shadow-sm">Belum ada data berita di database.</div>`;
        }
    } catch (error) {
        console.error('Gagal memuat berita admin:', error);
        container.innerHTML = `<div class="bg-white p-8 rounded-3xl border border-slate-200 text-center text-red-500 col-span-full shadow-sm">Gagal terhubung ke server database.</div>`;
    }
}

// --- FUNGSI MANAJEMEN STAF & APPROVAL PIMPINAN (DENGAN NOMOR URUT) ---
async function fetchAdminList() {
    const tableContainer = document.getElementById('table-admins-body')?.parentElement?.parentElement; 
    const tbody = document.getElementById('table-admins-body');
    const normalizedRole = (localStorage.getItem('userRole') || '').toLowerCase();
    if (!tbody || !['admin', 'pimpinan'].includes(normalizedRole)) return;

    if (tableContainer) {
        tableContainer.className = 'max-h-[450px] overflow-auto overscroll-contain rounded-2xl border border-slate-200 bg-white shadow-sm';
    }

    tbody.innerHTML = `<tr><td colspan="7" class="p-6 text-center text-slate-400">Memuat data staf dari database...</td></tr>`;

    try {
        const response = await fetch('api/get_users.php');
        const result = await response.json();
        if (!response.ok || !result.success) {
            throw new Error(result.message || 'Daftar akun tidak dapat dimuat.');
        }
        
        const currentUserRole = localStorage.getItem('userRole') || 'Pimpinan';
        let technicians = [];
        let technicianLoadError = '';
        if (currentUserRole.toLowerCase() === 'pimpinan') {
            try {
                const technicianResponse = await fetch('api/get_patrol_technicians.php');
                const technicianResult = await technicianResponse.json();
                if (!technicianResponse.ok || !technicianResult.success) {
                    throw new Error(technicianResult.message || 'Daftar teknisi patroli tidak dapat dimuat.');
                }
                technicians = technicianResult.data;
            } catch (error) {
                console.error('Gagal memuat pilihan teknisi:', error);
                technicianLoadError = error.message || 'Daftar teknisi patroli tidak dapat dimuat.';
            }
        }
        
        if (result.success && result.data && result.data.length > 0) {
            tbody.innerHTML = '';
            result.data.forEach((item, index) => {
                const tr = document.createElement('tr');
                tr.className = 'border-b border-slate-100 hover:bg-slate-50 transition align-middle';

                const numberCell = document.createElement('td');
                numberCell.className = 'sticky left-0 z-10 w-16 bg-white p-4 text-center font-bold text-slate-500';
                numberCell.textContent = String(index + 1);
                const nameCell = document.createElement('td');
                nameCell.className = 'p-4 font-bold text-slate-900';
                nameCell.textContent = item.nama;
                const identityCell = document.createElement('td');
                identityCell.className = 'p-4 text-slate-600';
                identityCell.textContent = item.nip;
                const roleCell = document.createElement('td');
                roleCell.className = 'p-4';
                const roleBadge = document.createElement('span');
                roleBadge.className = 'px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-brand-blue';
                roleBadge.textContent = item.role;
                roleCell.appendChild(roleBadge);

                const technicianCell = document.createElement('td');
                technicianCell.className = 'p-4';
                if (item.role === 'Teknisi') {
                    if (currentUserRole.toLowerCase() === 'pimpinan') {
                        if (technicianLoadError) {
                            technicianCell.textContent = technicianLoadError;
                            technicianCell.classList.add('text-rose-600');
                        } else {
                            const select = document.createElement('select');
                            select.id = `technician-link-${Number(item.id)}`;
                            select.className = 'min-w-40 rounded-lg border border-slate-300 bg-white p-2 text-xs';
                            select.setAttribute('aria-label', `Teknisi untuk akun ${item.nama}`);

                            const placeholder = document.createElement('option');
                            placeholder.value = '';
                            placeholder.textContent = 'Pilih teknisi';
                            select.appendChild(placeholder);

                            technicians.forEach(technician => {
                                const option = document.createElement('option');
                                option.value = String(technician.id_teknisi);
                                option.textContent = `${technician.username} (#${technician.id_teknisi})`;
                                select.appendChild(option);
                            });

                            const linkedTechnicianId = item.id_teknisi === null
                                ? ''
                                : String(item.id_teknisi);
                            if (linkedTechnicianId && !technicians.some(
                                technician => String(technician.id_teknisi) === linkedTechnicianId
                            )) {
                                const missingOption = document.createElement('option');
                                missingOption.value = linkedTechnicianId;
                                missingOption.textContent = `ID ${linkedTechnicianId} (tidak ditemukan)`;
                                select.appendChild(missingOption);
                            }
                            select.value = linkedTechnicianId;

                            const linkButton = document.createElement('button');
                            linkButton.type = 'button';
                            linkButton.className = 'mt-2 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-brand-blue hover:bg-blue-100';
                            linkButton.textContent = 'Simpan tautan';
                            linkButton.addEventListener('click', () => linkTechnician(item.id));
                            technicianCell.append(select, linkButton);
                        }
                    } else {
                        technicianCell.textContent = item.id_teknisi
                            ? `ID ${item.id_teknisi}`
                            : 'Belum ditautkan';
                    }
                } else {
                    technicianCell.textContent = '-';
                }

                const statusCell = document.createElement('td');
                statusCell.className = 'min-w-[180px] whitespace-nowrap p-4';
                const statusBadge = document.createElement('span');
                statusBadge.className = item.status === 'approved'
                    ? 'inline-flex items-center whitespace-nowrap rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-bold text-emerald-700'
                    : 'inline-flex items-center whitespace-nowrap rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold text-amber-700';
                statusBadge.textContent = item.status === 'approved'
                    ? 'Disetujui'
                    : 'Pending (Menunggu Acc)';
                statusCell.appendChild(statusBadge);

                const actionCell = document.createElement('td');
                actionCell.className = 'min-w-[180px] whitespace-nowrap p-4';
                if (currentUserRole.toLowerCase() === 'pimpinan') {
                    if (item.status !== 'approved') {
                        const approveButton = document.createElement('button');
                        approveButton.type = 'button';
                        approveButton.className = 'mr-2 inline-flex items-center justify-center whitespace-nowrap rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50';
                        approveButton.textContent = 'Setujui';
                        approveButton.disabled = item.role === 'Teknisi' && !item.id_teknisi;
                        if (approveButton.disabled) {
                            approveButton.title = 'Tautkan akun dengan data teknisi terlebih dahulu.';
                        }
                        approveButton.addEventListener('click', () => approveAdmin(item.id));
                        actionCell.appendChild(approveButton);
                    }

                    if (Number(item.is_current_user) === 1) {
                        const currentUserLabel = document.createElement('span');
                        currentUserLabel.className = 'text-[11px] italic text-slate-400';
                        currentUserLabel.textContent = 'Akun Anda';
                        actionCell.appendChild(currentUserLabel);
                    } else {
                        const deleteButton = document.createElement('button');
                        deleteButton.type = 'button';
                        deleteButton.className = 'inline-flex items-center justify-center whitespace-nowrap rounded-xl bg-red-100 px-3.5 py-1.5 text-xs font-bold text-red-700 shadow-sm transition hover:bg-red-200';
                        deleteButton.textContent = 'Hapus';
                        deleteButton.addEventListener('click', () => deleteAdmin(item.id, item.nama));
                        actionCell.appendChild(deleteButton);
                    }
                } else {
                    actionCell.textContent = 'Akses terbatas';
                    actionCell.className += ' text-[11px] italic text-slate-400';
                }

                tr.append(numberCell, nameCell, identityCell, roleCell, technicianCell, statusCell, actionCell);
                tbody.appendChild(tr);
            });
        } else {
            tbody.innerHTML = `<tr><td colspan="7" class="p-6 text-center text-slate-400">Belum ada data staf di database.</td></tr>`;
        }
    } catch (error) {
        console.error('Gagal memuat data staf:', error);
        tbody.innerHTML = `<tr><td colspan="7" class="p-6 text-center text-red-500">${escapeHtml(error.message)}</td></tr>`;
    }
}

async function linkTechnician(userId) {
    const select = document.getElementById(`technician-link-${Number(userId)}`);
    const technicianId = select?.value;
    if (!technicianId) {
        alert('Pilih data teknisi terlebih dahulu.');
        return;
    }

    if (!confirm('Tautkan akun ini ke identitas teknisi yang dipilih?')) return;

    try {
        const response = await fetch('api/link_technician.php', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ user_id: String(userId), id_teknisi: technicianId })
        });
        const result = await response.json();
        if (!response.ok || !result.success) {
            throw new Error(result.message || 'Akun belum dapat ditautkan.');
        }

        alert(result.message);
        fetchAdminList();
    } catch (error) {
        console.error('Gagal menautkan akun teknisi:', error);
        alert(error.message || 'Akun belum dapat ditautkan.');
    }
}

// Fungsi untuk mengeksekusi Acc akun oleh Pimpinan
async function approveAdmin(id) {
    if (confirm("Apakah Anda ingin menyetujui (acc) akun staf ini?")) {
        try {
            const response = await fetch('api/approve_admin.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: 'id=' + id
            });
            const result = await response.json();
            if (result.success) {
                alert(result.message);
                fetchAdminList();
            } else {
                alert('Gagal: ' + result.message);
            }
        } catch (error) {
            console.error('Error:', error);
            alert('Terjadi kesalahan koneksi.');
        }
    }
}

// Fungsi untuk menghapus akun staf oleh Pimpinan
async function deleteAdmin(id, nama) {
    if (Number(id) === Number(localStorage.getItem('userId'))) {
        alert('Anda tidak dapat menghapus akun yang sedang digunakan.');
        return;
    }

    if (confirm(`Apakah Anda yakin ingin menghapus akun "${nama}"?`)) {
        try {
            const response = await fetch('api/delete_admin.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: 'id=' + id
            });
            const result = await response.json();
            if (result.success) {
                alert('Akun berhasil dihapus!');
                fetchAdminList();
            } else {
                alert('Gagal menghapus akun: ' + result.message);
            }
        } catch (error) {
            console.error('Error:', error);
            alert('Terjadi kesalahan koneksi.');
        }
    }
}

// --- AUTHENTICATION & MODALS ---
async function handleLoginSubmit(event) {
    event.preventDefault();
    
    const loginData = {
        nip: document.getElementById('login-email').value,
        password: document.getElementById('login-pass').value,
        role: document.getElementById('login-role').value
    };

    try {
        const response = await fetch('api/login.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(loginData)
        });
        const result = await response.json();
        
        if (result.success) {
            localStorage.setItem('isLoggedIn', 'true');
            localStorage.setItem('userRole', result.user.role);
            localStorage.setItem('userName', result.user.nama);
            localStorage.setItem('userId', result.user.id);

            closeLoginModal();
            applyLoginState();
            switchView('admin');
        } else {
            alert('Login Gagal: ' + result.message);
        }
    } catch (error) {
        console.error('Error:', error);
        alert('Terjadi kesalahan koneksi ke server database.');
    }
}

function openLoginModal() {
    const modal = document.getElementById('modal-login');
    if (modal) modal.classList.remove('hidden');
}

function closeLoginModal() {
    const modal = document.getElementById('modal-login');
    if (modal) modal.classList.add('hidden');
}

async function logoutAdmin() {
    try {
        const response = await fetch('api/logout.php', { method: 'POST' });
        if (!response.ok) throw new Error('Server menolak permintaan keluar.');
    } catch (error) {
        console.error('Gagal mengakhiri sesi:', error);
        alert('Gagal keluar dari sesi. Periksa koneksi lalu coba lagi.');
        return;
    }

    localStorage.removeItem('isLoggedIn');
    localStorage.removeItem('userRole');
    localStorage.removeItem('userName');
    localStorage.removeItem('userId');

    applyLoginState();
    switchView('client');
    switchPage('hero');
}

function openRegisterModal() {
    closeLoginModal();
    const modal = document.getElementById('modal-register');
    if (modal) modal.classList.remove('hidden');
}

function closeRegisterModal() {
    const modal = document.getElementById('modal-register');
    if (modal) modal.classList.add('hidden');
}

async function handleRegisterSubmit(event) {
    event.preventDefault();
    
    const dataPayload = {
        nama: document.getElementById('reg-name').value,
        nip: document.getElementById('reg-email').value,
        password: document.getElementById('reg-pass').value,
        role: document.getElementById('reg-role').value
    };

    try {
        const response = await fetch('api/add_admin.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(dataPayload)
        });
        const result = await response.json();
        
        if (result.success) {
            alert(result.message);
            closeRegisterModal();
            openLoginModal();
        } else {
            alert('Gagal: ' + result.message);
        }
    } catch (error) {
        console.error('Error:', error);
        alert('Terjadi kesalahan koneksi ke server.');
    }
}

// --- MODAL BERITA (DENGAN TANGGAL & PENGAMANAN GAMBAR LAMA) ---
function openNewsModal(item = null) {
    const modal = document.getElementById('modal-news');
    const titleEl = document.getElementById('news-modal-title');
    if (!modal) return;

    modal.classList.remove('hidden');
    if (item && item.id) {
        if (titleEl) titleEl.innerText = 'Edit Berita & Kegiatan';
        document.getElementById('news-id').value = item.id;
        document.getElementById('news-title').value = item.title;
        document.getElementById('news-category').value = item.category;
        
        if (item.created_at) {
            const formattedDate = item.created_at.split(' ')[0];
            document.getElementById('news-date').value = formattedDate;
        } else {
            document.getElementById('news-date').value = new Date().toISOString().split('T')[0];
        }

        document.getElementById('news-summary').value = item.summary;
        document.getElementById('news-old-image').value = item.image_url || '';
        document.getElementById('news-image-file').value = '';
    } else {
        if (titleEl) titleEl.innerText = 'Tambah Berita Baru';
        document.getElementById('form-news').reset();
        document.getElementById('news-id').value = '';
        document.getElementById('news-old-image').value = '';
        document.getElementById('news-date').value = new Date().toISOString().split('T')[0];
    }
}

function closeNewsModal() {
    const modal = document.getElementById('modal-news');
    if (modal) modal.classList.add('hidden');
}

async function handleNewsSubmit(event) {
    event.preventDefault();
    
    const formData = new FormData();
    formData.append('id', document.getElementById('news-id').value);
    formData.append('title', document.getElementById('news-title').value);
    formData.append('category', document.getElementById('news-category').value);
    formData.append('created_at', document.getElementById('news-date').value);
    formData.append('summary', document.getElementById('news-summary').value);
    
    const oldImage = document.getElementById('news-old-image').value;
    formData.append('old_image', oldImage);
    
    const imageFile = document.getElementById('news-image-file').files[0];
    if (imageFile) {
        formData.append('image_file', imageFile);
    }

    try {
        const response = await fetch('api/save_news.php', {
            method: 'POST',
            body: formData
        });
        const result = await response.json();
        
        if (result.success) {
            alert(result.message);
            closeNewsModal();
            fetchNewsForAdmin();
            fetchNewsForPublic();
            fetchNewsForHome();
        } else {
            alert('Gagal: ' + result.message);
        }
    } catch (error) {
        console.error('Error:', error);
        alert('Terjadi kesalahan koneksi ke server database.');
    }
}

async function deleteNews(id, title) {
    if (confirm(`Apakah Anda yakin ingin menghapus berita "${title}"?`)) {
        try {
            const response = await fetch('api/delete_news.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: 'id=' + id
            });
            const result = await response.json();
            if (result.success) {
                alert('Berita berhasil dihapus!');
                fetchNewsForAdmin();
                fetchNewsForPublic();
                fetchNewsForHome();
            } else {
                alert('Gagal menghapus berita: ' + result.message);
            }
        } catch (error) {
            console.error('Error:', error);
            alert('Terjadi kesalahan koneksi.');
        }
    }
}

function togglePasswordVisibility(inputId, iconId) {
    const input = document.getElementById(inputId);
    const icon = document.getElementById(iconId);
    if (input.type === 'password') {
        input.type = 'text';
        icon.className = 'ph ph-eye-slash text-lg';
    } else {
        input.type = 'password';
        icon.className = 'ph ph-eye text-lg';
    }
}

function openPortofolioModal(item = null) {
    openPortfolioModal(item);
}

function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[character]);
}

function normalizePatrolStatus(value) {
    const status = String(value || '').trim();
    const normalized = status.toLowerCase();
    if (normalized === 'pending' || normalized === 'menunggu verifikasi') return 'Menunggu Verifikasi';
    if (normalized === 'disetujui') return 'Disetujui';
    if (normalized === 'perlu revisi') return 'Perlu Revisi';
    return status || 'Status tidak diketahui';
}

function formatPatrolDate(value) {
    const datePart = String(value || '').slice(0, 10);
    const date = new Date(`${datePart}T00:00:00`);
    return Number.isNaN(date.getTime())
        ? 'Tanggal tidak tersedia'
        : date.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

function validCoordinate(value, minimum, maximum) {
    if (value === null || value === undefined || value === '') return null;
    const coordinate = Number(value);
    return Number.isFinite(coordinate) && coordinate >= minimum && coordinate <= maximum
        ? coordinate
        : null;
}

function patrolStatusClasses(status) {
    if (status === 'Disetujui') return 'bg-emerald-100 text-emerald-700';
    if (status === 'Perlu Revisi') return 'bg-rose-100 text-rose-700';
    if (status === 'Menunggu Verifikasi') return 'bg-amber-100 text-amber-700';
    return 'bg-slate-100 text-slate-700';
}

function showPatrolMessage(message, type = 'error') {
    const container = document.getElementById('patrol-message');
    if (!container) return;
    container.textContent = message;
    container.className = type === 'error'
        ? 'rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700'
        : 'rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800';
}

function hidePatrolMessage() {
    const container = document.getElementById('patrol-message');
    if (container) container.classList.add('hidden');
}

async function fetchPatrolData() {
    const list = document.getElementById('patrol-report-list');
    if (!list) return;
    list.innerHTML = '<p class="text-xs text-slate-400 py-8 text-center">Memuat laporan patroli...</p>';
    hidePatrolMessage();

    try {
        const response = await fetch('api/get_patrol_data.php', { credentials: 'same-origin' });
        const result = await response.json();
        if (!response.ok || !result.success) {
            throw new Error(result.message || 'Data patroli tidak dapat dimuat.');
        }

        patrolReports = Array.isArray(result.data?.reports) ? result.data.reports : [];
        patrolRoutePoints = Array.isArray(result.data?.route_points) ? result.data.route_points : [];
        populatePatrolFilters();
        renderPatrolDashboard();
        if (patrolReports.length > 0 && !patrolReports.some(report => report.foto_tersedia)) {
            showPatrolMessage('Foto bukti belum tersedia. Admin dapat mengunggah foto melalui detail laporan; foto hanya terlihat oleh staf yang berwenang.', 'info');
        }
    } catch (error) {
        console.error('Gagal memuat data patroli:', error);
        const message = error.message === 'Silakan login kembali untuk melihat data patroli.'
            ? error.message
            : `${error.message} Pastikan database patroli sudah diimpor dan koneksi tersedia.`;
        showPatrolMessage(message);
        list.innerHTML = '<p class="text-xs text-slate-500 py-8 text-center">Tidak ada data yang ditampilkan.</p>';
        document.getElementById('patrol-total').textContent = '—';
        document.getElementById('patrol-pending').textContent = '—';
        document.getElementById('patrol-revision').textContent = '—';
        document.getElementById('patrol-approved').textContent = '—';
    }
}

async function fetchPatrolPdfArchives() {
    const status = document.getElementById('patrol-pdf-list-status');
    if (!status) return;
    status.textContent = 'Memuat arsip PDF...';

    try {
        const response = await fetch('api/get_patrol_pdfs.php', {
            credentials: 'same-origin'
        });
        const result = await response.json();
        if (!response.ok || !result.success || !Array.isArray(result.data)) {
            throw new Error(result.message || 'Arsip PDF belum dapat dimuat.');
        }

        patrolPdfArchives = result.data;
        renderPatrolPdfArchives();
        return true;
    } catch (error) {
        console.error('Gagal memuat arsip PDF patroli:', error);
        status.textContent = error.message || 'Arsip PDF belum dapat dimuat.';
        document.getElementById('patrol-pdf-week-list').innerHTML = '';
        return false;
    }
}

function renderPatrolPdfArchives() {
    const toDateInput = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const archivesByWeek = new Map();
    patrolPdfArchives.forEach(archive => {
        const uploadDate = String(archive.upload_date || '').slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(uploadDate)) throw new Error('Tanggal unggah pada arsip PDF tidak valid.');
        const [year, month, day] = uploadDate.split('-').map(Number);
        const uploadedOn = new Date(year, month - 1, day);
        const weekStart = new Date(year, month - 1, day - ((uploadedOn.getDay() + 6) % 7));
        const weekKey = toDateInput(weekStart);
        if (!archivesByWeek.has(weekKey)) archivesByWeek.set(weekKey, []);
        archivesByWeek.get(weekKey).push(archive);
    });

    const formatDateRangeValue = date => date.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
    });
    const status = document.getElementById('patrol-pdf-list-status');
    const list = document.getElementById('patrol-pdf-week-list');
    const weekSelect = document.getElementById('patrol-pdf-week-select');
    const weeks = [...archivesByWeek.entries()].sort(([first], [second]) => second.localeCompare(first));
    const previousWeek = weekSelect.value;
    patrolPdfArchivesByWeek = archivesByWeek;

    if (!weeks.length) {
        status.textContent = 'Belum ada PDF yang diunggah.';
        weekSelect.innerHTML = '<option value="">Belum ada minggu tersedia</option>';
        weekSelect.disabled = true;
        list.innerHTML = '<div class="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center"><i class="ph ph-file-pdf text-3xl text-slate-400"></i><p class="mt-2 text-sm font-semibold text-slate-700">Belum ada laporan PDF</p><p class="mt-1 text-xs text-slate-500">PDF yang diunggah akan muncul di sini.</p></div>';
        return;
    }

    weekSelect.disabled = false;
    weekSelect.innerHTML = '<option value="all">Semua minggu</option>' + weeks.map(([weekKey]) => {
        const [year, month, day] = weekKey.split('-').map(Number);
        const weekStart = new Date(year, month - 1, day);
        const weekEnd = new Date(year, month - 1, day + 6);
        return `<option value="${weekKey}">Minggu ${formatDateRangeValue(weekStart)} – ${formatDateRangeValue(weekEnd)} (${archivesByWeek.get(weekKey).length} PDF)</option>`;
    }).join('');
    weekSelect.value = archivesByWeek.has(previousWeek) ? previousWeek : 'all';
    renderSelectedPatrolPdfWeek();
}

function renderSelectedPatrolPdfWeek() {
    const weekSelect = document.getElementById('patrol-pdf-week-select');
    const list = document.getElementById('patrol-pdf-week-list');
    const search = document.getElementById('patrol-pdf-search');
    const status = document.getElementById('patrol-pdf-list-status');
    const query = search.value.trim().toLocaleLowerCase('id-ID');
    const selectedWeek = weekSelect.value;
    const canDeleteArchives = (localStorage.getItem('userRole') || '').toLowerCase() === 'admin';
    const latestArchive = patrolPdfArchives.reduce((latest, archive) =>
        !latest || String(archive.uploaded_at || '') > String(latest.uploaded_at || '')
            ? archive
            : latest,
    null);
    const formatDateRangeValue = date => date.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
    });
    const weeks = [...patrolPdfArchivesByWeek.entries()]
        .filter(([weekKey]) => selectedWeek === 'all' || selectedWeek === weekKey)
        .map(([weekKey, archives]) => [
            weekKey,
            archives.filter(archive =>
                String(archive.original_filename || '').toLocaleLowerCase('id-ID').includes(query)
            )
        ])
        .filter(([, archives]) => archives.length > 0);
    const visibleArchiveCount = weeks.reduce((count, [, archives]) => count + archives.length, 0);

    if (!visibleArchiveCount) {
        status.textContent = 'Tidak ada PDF yang cocok dengan pencarian atau filter minggu.';
        list.innerHTML = '<div class="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-xs text-slate-500">Tidak ada PDF yang cocok dengan pencarian atau minggu yang dipilih.</div>';
        return;
    }

    status.textContent = `Menampilkan ${visibleArchiveCount} dari ${patrolPdfArchives.length} PDF dalam ${weeks.length} minggu.`;
    list.innerHTML = weeks.map(([weekKey, archives]) => {
        const [year, month, day] = weekKey.split('-').map(Number);
        const weekStart = new Date(year, month - 1, day);
        const weekEnd = new Date(year, month - 1, day + 6);
        const sortedArchives = [...archives].sort((first, second) =>
            String(first.uploaded_at).localeCompare(String(second.uploaded_at))
            || Number(first.id) - Number(second.id)
        );
        return `
            <div class="rounded-xl border border-blue-100 bg-white">
                <div class="flex items-center justify-between gap-3 border-b border-blue-50 p-4 text-xs font-bold text-slate-800">
                    <span>Minggu ${formatDateRangeValue(weekStart)} – ${formatDateRangeValue(weekEnd)}</span>
                    <span class="shrink-0 rounded-full bg-blue-100 px-2.5 py-1 text-[10px] text-blue-800">${sortedArchives.length} PDF</span>
                </div>
                <div class="space-y-4 p-3 sm:p-4">
                    ${sortedArchives.map(archive => {
                        const uploadedAt = new Date(String(archive.uploaded_at || '').replace(' ', 'T'));
                        const uploadedLabel = Number.isNaN(uploadedAt.getTime())
                            ? formatPatrolDate(archive.upload_date)
                            : uploadedAt.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
                        const isLatest = latestArchive && String(archive.id) === String(latestArchive.id);
                        return `
                            <article id="patrol-pdf-archive-${escapeHtml(archive.id)}" class="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3 sm:p-4">
                                <details class="group min-w-0 flex-1" ${isLatest ? 'open' : ''}>
                                    <summary class="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 rounded-xl p-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
                                        <span class="min-w-0 flex-1">
                                            <span class="block break-words text-xs font-bold text-slate-900">${escapeHtml(archive.original_filename)}</span>
                                            <span class="mt-1 block text-[10px] text-slate-500">Diunggah ${escapeHtml(uploadedLabel)}</span>
                                        </span>
                                        <span class="flex shrink-0 items-center gap-2">
                                            ${isLatest ? '<span class="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">Terbaru</span>' : ''}
                                            <span class="text-[10px] font-semibold text-brand-blue">Pratinjau</span>
                                            <i class="ph ph-caret-down text-sm text-slate-500 transition-transform group-open:rotate-180"></i>
                                        </span>
                                    </summary>
                                    <div class="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2 sm:p-3">
                                        <iframe title="Pratinjau PDF ${escapeHtml(archive.original_filename)}" src="api/get_patrol_pdf.php?id=${encodeURIComponent(archive.id)}" class="h-[65vh] min-h-[400px] w-full rounded-lg border border-slate-200 bg-white" loading="lazy"></iframe>
                                    </div>
                                </details>
                                ${canDeleteArchives ? `<button type="button" data-patrol-pdf-delete data-archive-id="${escapeHtml(archive.id)}" data-filename="${escapeHtml(archive.original_filename)}" aria-label="Hapus ${escapeHtml(archive.original_filename)}" class="shrink-0 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[10px] font-bold text-red-700 transition hover:bg-red-100 focus:outline-none focus:ring-2 focus:ring-red-400">Hapus</button>` : ''}
                            </article>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    }).join('');
}

async function deletePatrolPdfArchive(archiveId, filename, button) {
    if ((localStorage.getItem('userRole') || '').toLowerCase() !== 'admin') return;
    if (!window.confirm(`Hapus PDF "${filename}"? File yang dihapus tidak dapat dipulihkan.`)) return;

    const status = document.getElementById('patrol-pdf-upload-status');
    button.disabled = true;
    status.textContent = 'Menghapus arsip PDF...';

    try {
        const response = await fetch('api/delete_patrol_pdf.php', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
            body: new URLSearchParams({ id: String(archiveId) })
        });
        const result = await response.json();
        if (!response.ok || !result.success) {
            if (result.archiveDeleted) await fetchPatrolPdfArchives();
            throw new Error(result.message || 'Arsip PDF belum dapat dihapus.');
        }

        const refreshed = await fetchPatrolPdfArchives();
        status.textContent = refreshed
            ? result.message
            : 'Arsip terhapus, tetapi daftar arsip gagal dimuat ulang.';
    } catch (error) {
        console.error('Gagal menghapus arsip PDF patroli:', error);
        status.textContent = error.message || 'Arsip PDF belum dapat dihapus.';
    } finally {
        button.disabled = false;
    }
}

async function uploadPatrolPdf(event) {
    event.preventDefault();
    if ((localStorage.getItem('userRole') || '').toLowerCase() !== 'admin') return;

    const form = document.getElementById('patrol-pdf-upload-form');
    const fileInput = document.getElementById('patrol-pdf-file');
    const button = document.getElementById('patrol-pdf-upload-button');
    const status = document.getElementById('patrol-pdf-upload-status');
    const file = fileInput.files?.[0];
    if (!file) {
        status.textContent = 'Pilih file PDF terlebih dahulu.';
        return;
    }
    if (!file.name.toLowerCase().endsWith('.pdf') || file.size > 20 * 1024 * 1024) {
        status.textContent = 'Pilih file PDF dengan ukuran maksimal 20 MB.';
        return;
    }

    const formData = new FormData(form);
    button.disabled = true;
    status.textContent = 'Mengunggah PDF...';

    try {
        const response = await fetch('api/upload_patrol_pdf.php', {
            method: 'POST',
            credentials: 'same-origin',
            body: formData
        });
        const result = await response.json();
        if (!response.ok || !result.success) {
            throw new Error(result.message || 'PDF laporan belum dapat diunggah.');
        }

        form.reset();
        status.textContent = result.message;
        await fetchPatrolPdfArchives();
    } catch (error) {
        console.error('Gagal mengunggah PDF patroli:', error);
        status.textContent = error.message || 'PDF laporan belum dapat diunggah.';
    } finally {
        button.disabled = false;
    }
}

function populatePatrolFilters() {
    const technicianSelect = document.getElementById('patrol-technician');
    const statusSelect = document.getElementById('patrol-status');
    const currentTechnician = technicianSelect.value;
    const currentStatus = statusSelect.value;
    const technicians = [...new Set(patrolReports.map(report => String(report.username || '').trim()).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, 'id'));
    const statuses = [...new Set(patrolReports.map(report => normalizePatrolStatus(report.status_laporan)))]
        .sort((a, b) => a.localeCompare(b, 'id'));

    technicianSelect.innerHTML = '<option value="">Semua teknisi</option>' +
        technicians.map(name => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join('');
    statusSelect.innerHTML = '<option value="">Semua status</option>' +
        statuses.map(status => `<option value="${escapeHtml(status)}">${escapeHtml(status)}</option>`).join('');

    if (technicians.includes(currentTechnician)) technicianSelect.value = currentTechnician;
    if (statuses.includes(currentStatus)) statusSelect.value = currentStatus;
}

function getFilteredPatrolReports(ignoreStatus = false) {
    const search = document.getElementById('patrol-search').value.trim().toLocaleLowerCase('id');
    const technician = document.getElementById('patrol-technician').value;
    const status = document.getElementById('patrol-status').value;
    const dateFrom = document.getElementById('patrol-date-from').value;
    const dateTo = document.getElementById('patrol-date-to').value;

    return patrolReports.filter(report => {
        const reportDate = String(report.tanggal || '').slice(0, 10);
        const searchable = [
            report.username,
            report.lokasi_area,
            report.kondisi_fisik,
            report.potensi_ancaman,
            report.catatan,
            normalizePatrolStatus(report.status_laporan)
        ].join(' ').toLocaleLowerCase('id');

        return (!search || searchable.includes(search))
            && (!technician || report.username === technician)
            && (ignoreStatus || !status || normalizePatrolStatus(report.status_laporan) === status)
            && (!dateFrom || reportDate >= dateFrom)
            && (!dateTo || reportDate <= dateTo);
    });
}

function renderPatrolDashboard() {
    const filteredReports = getFilteredPatrolReports();
    const reportsForSummary = getFilteredPatrolReports(true);
    const selectedStatus = document.getElementById('patrol-status').value;
    document.getElementById('patrol-total').textContent = reportsForSummary.length;
    document.getElementById('patrol-pending').textContent = reportsForSummary.filter(report => normalizePatrolStatus(report.status_laporan) === 'Menunggu Verifikasi').length;
    document.getElementById('patrol-revision').textContent = reportsForSummary.filter(report => normalizePatrolStatus(report.status_laporan) === 'Perlu Revisi').length;
    document.getElementById('patrol-approved').textContent = reportsForSummary.filter(report => normalizePatrolStatus(report.status_laporan) === 'Disetujui').length;
    document.querySelectorAll('#patrol-status-summary [data-patrol-status-filter]').forEach(button => {
        const isSelected = (button.dataset.patrolStatusFilter || '') === selectedStatus;
        button.setAttribute('aria-pressed', String(isSelected));
        button.classList.toggle('ring-2', isSelected);
        button.classList.toggle('ring-brand-blue', isSelected);
        button.classList.toggle('border-brand-blue', isSelected);
        button.classList.toggle('bg-blue-50', isSelected);
    });

    const locatedReports = filteredReports.filter(report =>
        validCoordinate(report.latitude, -90, 90) !== null
        && validCoordinate(report.longitude, -180, 180) !== null
    );
    const invalidLocationCount = filteredReports.length - locatedReports.length;
    document.getElementById('patrol-result-count').textContent =
        `${filteredReports.length} laporan ditampilkan${invalidLocationCount ? ` · ${invalidLocationCount} tanpa koordinat valid` : ''}`;
    document.getElementById('patrol-map-count').textContent = `${locatedReports.length} titik laporan`;

    renderPatrolMap(locatedReports);
    renderPatrolReportList(filteredReports);
}

async function printPatrolReports() {
    const dateFrom = document.getElementById('patrol-date-from').value;
    const dateTo = document.getElementById('patrol-date-to').value;
    if (dateFrom && dateTo && dateFrom > dateTo) {
        showPatrolMessage('Tanggal awal tidak boleh melewati tanggal akhir.');
        return;
    }

    const reports = getFilteredPatrolReports();
    if (!reports.length) {
        showPatrolMessage('Tidak ada laporan yang sesuai dengan filter untuk dicetak.', 'info');
        return;
    }

    const technicianSelect = document.getElementById('patrol-technician');
    const statusSelect = document.getElementById('patrol-status');
    const technicianLabel = technicianSelect.value
        ? technicianSelect.selectedOptions[0].textContent
        : 'Semua teknisi';
    const statusLabel = statusSelect.value
        ? statusSelect.selectedOptions[0].textContent
        : 'Semua status';
    const search = document.getElementById('patrol-search').value.trim();
    const reportDates = reports
        .map(report => String(report.tanggal || '').slice(0, 10))
        .filter(date => /^\d{4}-\d{2}-\d{2}$/.test(date))
        .sort();
    const reportTimes = reports
        .map(report => String(report.tanggal || '').match(/[T ](\d{2}:\d{2})(?::\d{2})?/))
        .filter(Boolean)
        .map(match => match[1])
        .sort();
    const actualPeriod = reportDates.length > 1
        ? `${formatPatrolDate(reportDates[0])} s.d. ${formatPatrolDate(reportDates[reportDates.length - 1])}`
        : reportDates.length
            ? formatPatrolDate(reportDates[0])
            : 'Tanggal tidak tersedia';
    const periodLabel = dateFrom && dateTo
        ? `${formatPatrolDate(dateFrom)} - ${formatPatrolDate(dateTo)}`
        : dateFrom
            ? `Mulai ${formatPatrolDate(dateFrom)}`
            : dateTo
                ? `Sampai ${formatPatrolDate(dateTo)}`
                : actualPeriod;
    const timeLabel = reportTimes.length
        ? `${reportTimes[0]} - ${reportTimes[reportTimes.length - 1]} WITA`
        : 'Waktu tidak tercatat';
    const statusCounts = reports.reduce((counts, report) => {
        const status = normalizePatrolStatus(report.status_laporan);
        counts[status] = (counts[status] || 0) + 1;
        return counts;
    }, {});
    const statusSummary = [
        `Menunggu ${statusCounts['Menunggu Verifikasi'] || 0}`,
        `Revisi ${statusCounts['Perlu Revisi'] || 0}`,
        `Disetujui ${statusCounts.Disetujui || 0}`
    ].join(' · ');
    const locations = [...new Set(reports.map(report => String(report.lokasi_area || '').trim()).filter(Boolean))];
    const coverageSummary = locations.length
        ? `${locations.slice(0, 2).join(', ')}${locations.length > 2 ? `, dan ${locations.length - 2} lokasi lainnya` : ''}`
        : 'Lokasi tidak tercatat';
    const printedAt = new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' });
    const reportCards = reports.map((report, index) => {
        const status = normalizePatrolStatus(report.status_laporan);
        const statusClass = status === 'Disetujui'
            ? 'approved'
            : status === 'Perlu Revisi'
                ? 'revision'
                : status === 'Menunggu Verifikasi'
                    ? 'pending'
                    : 'other';
        const latitude = validCoordinate(report.latitude, -90, 90);
        const longitude = validCoordinate(report.longitude, -180, 180);
        const coordinates = latitude === null || longitude === null
            ? 'Koordinat tidak tersedia'
            : `${latitude.toFixed(7)}, ${longitude.toFixed(7)}`;
        const timeMatch = String(report.tanggal || '').match(/[T ](\d{2}:\d{2})(?::\d{2})?/);
        const reportTime = timeMatch ? `${timeMatch[1]} WITA` : 'Waktu tidak tersedia';
        const photo = report.foto_tersedia === true
            ? `<div><img class="print-photo" src="api/get_patrol_photo.php?report_id=${encodeURIComponent(String(report.id))}" alt="Bukti foto patroli laporan ${index + 1}"><span class="print-photo-fallback" hidden>Foto tidak dapat dimuat</span></div>`
            : '<span class="print-photo-fallback">Foto bukti belum tersedia</span>';
        return `
            <article class="print-report-card">
                <header class="print-report-heading">
                    <div>
                        <h3 class="print-report-title"><span class="print-number">${index + 1}.</span>${escapeHtml(report.lokasi_area || 'Lokasi tidak tersedia')}</h3>
                        <span class="print-subtext">${escapeHtml(formatPatrolDate(report.tanggal))} · ${escapeHtml(reportTime)} · Teknisi: ${escapeHtml(report.username || 'Tidak diketahui')}</span>
                    </div>
                    <span class="print-status ${statusClass}">${escapeHtml(status)}</span>
                </header>
                <div class="print-report-body">
                    <div>${photo}</div>
                    <div class="print-report-fields">
                        <div class="print-detail">
                            <p class="print-detail-label">Titik koordinat</p>
                            <p class="print-detail-value print-coordinate">${escapeHtml(coordinates)}</p>
                        </div>
                        <div class="print-detail">
                            <p class="print-detail-label">Kondisi fisik</p>
                            <p class="print-detail-value">${escapeHtml(report.kondisi_fisik || 'Tidak dicatat')}</p>
                        </div>
                        <div class="print-detail">
                            <p class="print-detail-label">Potensi ancaman</p>
                            <p class="print-detail-value">${escapeHtml(report.potensi_ancaman || 'Tidak dicatat')}</p>
                        </div>
                        <div class="print-detail">
                            <p class="print-detail-label">Catatan</p>
                            <p class="print-detail-value">${escapeHtml(report.catatan || 'Tidak dicatat')}</p>
                        </div>
                    </div>
                </div>
            </article>
        `;
    }).join('');

    const printContent = document.getElementById('patrol-print-content');
    printContent.innerHTML = `
        <header class="print-header">
            <div>
                <h1>LAPORAN REKAPITULASI PATROLI LAPANGAN</h1>
                <p class="print-subtitle">Sistem Pemeliharaan Infrastruktur OSP Lintasarta Samarinda</p>
                <p class="print-generated">Dicetak pada ${escapeHtml(printedAt)} · ${reports.length} laporan</p>
            </div>
            <img class="print-logo" src="assets/images/logo.png" alt="Logo Lintasarta">
        </header>
        <section class="print-summary" aria-label="Ringkasan laporan patroli">
            <div class="print-summary-item"><span class="print-label">Tanggal patroli:</span><span class="print-value">${escapeHtml(periodLabel)}</span></div>
            <div class="print-summary-item"><span class="print-label">Total kegiatan:</span><span class="print-value">${reports.length} laporan</span></div>
            <div class="print-summary-item"><span class="print-label">Waktu operasional:</span><span class="print-value">${escapeHtml(timeLabel)}</span></div>
            <div class="print-summary-item"><span class="print-label">Teknisi:</span><span class="print-value">${escapeHtml(technicianLabel)}</span></div>
            <div class="print-summary-item"><span class="print-label">Wilayah cakupan:</span><span class="print-value">${escapeHtml(coverageSummary)}</span></div>
            <div class="print-summary-item"><span class="print-label">Status ringkasan:</span><span class="print-value">${escapeHtml(statusSummary)}</span></div>
            ${statusSelect.value ? `<div class="print-summary-item"><span class="print-label">Filter status:</span><span class="print-value">${escapeHtml(statusLabel)}</span></div>` : ''}
            ${search ? `<div class="print-summary-item"><span class="print-label">Pencarian:</span><span class="print-value">${escapeHtml(search)}</span></div>` : ''}
        </section>
        <h2 class="print-section-title">DETAIL HASIL PEMANTAUAN LAPANGAN</h2>
        <section class="print-report-list" aria-label="Daftar laporan patroli">${reportCards}</section>
        <section class="print-signatures" aria-label="Kolom tanda tangan">
            <div>
                <p>Mengetahui,</p>
                <p>Pimpinan</p>
                <div class="print-signature-space"></div>
                <div class="print-signature-line"></div>
                <p class="print-signature-name">( Nama / Jabatan )</p>
            </div>
            <div>
                <p>Pelaksana,</p>
                <p>Teknisi Patroli</p>
                <div class="print-signature-space"></div>
                <div class="print-signature-line"></div>
                <p class="print-signature-name">( Nama Teknisi )</p>
            </div>
        </section>
    `;
    printContent.setAttribute('aria-hidden', 'false');

    const button = document.getElementById('patrol-print-button');
    const previousTitle = document.title;
    const filenamePeriod = reportDates.length ? reportDates[0] : 'rekap';
    button.disabled = true;
    button.textContent = 'Menyiapkan PDF...';

    const images = Array.from(printContent.querySelectorAll('img'));
    const imageLoads = images.map(image => new Promise(resolve => {
        let settled = false;
        const finish = loaded => {
            if (settled) return;
            settled = true;
            window.clearTimeout(timeoutId);
            if (!loaded) {
                image.hidden = true;
                if (image.classList.contains('print-photo') && image.nextElementSibling) {
                    image.nextElementSibling.hidden = false;
                }
            }
            resolve();
        };
        const timeoutId = window.setTimeout(() => finish(false), 8000);
        image.addEventListener('load', () => finish(true), { once: true });
        image.addEventListener('error', () => finish(false), { once: true });
        if (image.complete) finish(image.naturalWidth > 0);
    }));

    try {
        await Promise.all(imageLoads);
        document.title = `Laporan Patroli ${filenamePeriod}`;
        window.print();
    } catch (error) {
        console.error('Gagal menyiapkan cetak laporan patroli:', error);
        showPatrolMessage('Laporan belum dapat disiapkan untuk dicetak. Silakan coba lagi.');
    } finally {
        document.title = previousTitle;
        printContent.innerHTML = '';
        printContent.setAttribute('aria-hidden', 'true');
        button.disabled = false;
        button.innerHTML = '<i class="ph ph-printer mr-1"></i> Cetak / Simpan PDF';
    }
}

function renderPatrolMap(reports) {
    const mapContainer = document.getElementById('patrol-map');
    if (!mapContainer) return;
    if (!window.L) {
        mapContainer.textContent = 'Peta tidak dapat dimuat. Periksa koneksi internet untuk memuat Leaflet.';
        return;
    }

    if (!patrolMap) {
        patrolMap = L.map(mapContainer).setView([-0.5, 117.15], 11);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '&copy; OpenStreetMap contributors'
        }).addTo(patrolMap);
        patrolMapLayer = L.layerGroup().addTo(patrolMap);
    }

    patrolMapLayer.clearLayers();
    const bounds = [];
    reports.forEach(report => {
        const latitude = validCoordinate(report.latitude, -90, 90);
        const longitude = validCoordinate(report.longitude, -180, 180);
        if (latitude === null || longitude === null) return;
        const status = normalizePatrolStatus(report.status_laporan);
        const marker = L.marker([latitude, longitude]).addTo(patrolMapLayer);
        marker.bindPopup(`
            <div class="space-y-1">
                <strong>${escapeHtml(report.lokasi_area || 'Lokasi tidak tersedia')}</strong>
                <p>${escapeHtml(report.username || 'Teknisi tidak diketahui')} · ${escapeHtml(formatPatrolDate(report.tanggal))}</p>
                <p>Status: ${escapeHtml(status)}</p>
                <button type="button" data-patrol-open="${Number(report.id)}" class="mt-1 text-blue-700 font-bold">Lihat detail</button>
            </div>
        `);
        bounds.push([latitude, longitude]);
    });

    if (!['admin', 'pimpinan'].includes((localStorage.getItem('userRole') || '').toLowerCase())) {
        patrolRoutePoints.forEach(point => {
            const latitude = validCoordinate(point.latitude, -90, 90);
            const longitude = validCoordinate(point.longitude, -180, 180);
            if (latitude === null || longitude === null) return;
            L.circleMarker([latitude, longitude], {
                radius: 6,
                color: '#1d4ed8',
                fillColor: '#60a5fa',
                fillOpacity: 0.9,
                weight: 2
            }).bindPopup(`<strong>${escapeHtml(point.kode_patok || 'Titik jalur')}</strong><br>${escapeHtml(point.nama_objek || '')}`).addTo(patrolMapLayer);
            bounds.push([latitude, longitude]);
        });
    }

    if (bounds.length > 1) patrolMap.fitBounds(bounds, { padding: [24, 24], maxZoom: 14 });
    else if (bounds.length === 1) patrolMap.setView(bounds[0], 14);
    else patrolMap.setView([-0.5, 117.15], 11);
    window.setTimeout(() => patrolMap.invalidateSize(), 50);
}

function renderPatrolReportList(reports) {
    const container = document.getElementById('patrol-report-list');
    if (!reports.length) {
        container.innerHTML = '<p class="text-xs text-slate-400 py-8 text-center">Tidak ada laporan yang cocok dengan filter.</p>';
        return;
    }

    container.innerHTML = reports.map(report => {
        const status = normalizePatrolStatus(report.status_laporan);
        return `
            <article class="rounded-2xl border border-slate-200 p-4 hover:border-blue-200 hover:shadow-sm transition">
                <div class="flex items-start justify-between gap-2">
                    <h5 class="font-bold text-sm text-slate-900">${escapeHtml(report.lokasi_area || 'Lokasi tidak tersedia')}</h5>
                    <span class="shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${patrolStatusClasses(status)}">${escapeHtml(status)}</span>
                </div>
                <p class="mt-2 text-xs text-slate-500">${escapeHtml(report.username || 'Teknisi tidak diketahui')} · ${escapeHtml(formatPatrolDate(report.tanggal))}</p>
                <p class="mt-2 text-xs text-slate-700"><span class="font-semibold">Kondisi:</span> ${escapeHtml(report.kondisi_fisik || 'Tidak dicatat')}</p>
                <p class="mt-1 text-xs text-slate-600 line-clamp-2">${escapeHtml(report.potensi_ancaman || report.catatan || 'Tidak ada catatan tambahan')}</p>
                <button type="button" data-patrol-open="${Number(report.id)}" class="mt-3 text-xs font-bold text-brand-blue hover:underline">Lihat detail laporan <i class="ph ph-arrow-right"></i></button>
            </article>
        `;
    }).join('');
}

function openPatrolDetail(reportId) {
    const report = patrolReports.find(item => Number(item.id) === Number(reportId));
    if (!report) return;

    const status = normalizePatrolStatus(report.status_laporan);
    const statusElement = document.getElementById('patrol-detail-status');
    statusElement.textContent = status;
    statusElement.className = `inline-flex px-3 py-1 rounded-full text-[11px] font-bold ${patrolStatusClasses(status)}`;
    document.getElementById('patrol-detail-title').textContent = report.lokasi_area || 'Lokasi tidak tersedia';
    document.getElementById('patrol-detail-date').textContent = `${formatPatrolDate(report.tanggal)} · Teknisi ${report.username || 'tidak diketahui'}`;

    const fields = [
        ['Kondisi fisik', report.kondisi_fisik],
        ['Potensi ancaman', report.potensi_ancaman],
        ['Catatan', report.catatan],
        ['Akurasi GPS', report.akurasi_gps ? `${report.akurasi_gps} m` : 'Tidak tersedia'],
        ['Admin revisi', report.admin_revisi],
        ['ID teknisi', report.id_teknisi]
    ];
    document.getElementById('patrol-detail-fields').innerHTML = fields.map(([label, value]) => `
        <div class="rounded-xl bg-slate-50 p-3">
            <p class="text-[10px] uppercase tracking-wide font-bold text-slate-400">${escapeHtml(label)}</p>
            <p class="mt-1 text-xs text-slate-700 whitespace-pre-wrap break-words">${escapeHtml(value || 'Tidak tersedia')}</p>
        </div>
    `).join('');

    const photoContainer = document.getElementById('patrol-detail-photo-container');
    const photo = document.getElementById('patrol-detail-photo');
    const photoFallback = document.getElementById('patrol-detail-photo-fallback');
    const photoUpload = document.getElementById('patrol-detail-photo-upload');
    const photoUploadInput = document.getElementById('patrol-photo-upload-input');
    const photoUploadStatus = document.getElementById('patrol-photo-upload-status');
    const filename = String(report.foto || '').split(/[\\/]/).pop();
    const isAdmin = localStorage.getItem('isLoggedIn') === 'true'
        && (localStorage.getItem('userRole') || '').toLowerCase() === 'admin';
    photoUpload.dataset.reportId = String(report.id);
    photoUpload.classList.toggle('hidden', !isAdmin);
    photoUploadInput.value = '';
    photoUploadStatus.textContent = '';
    photoContainer.classList.toggle('hidden', !filename);
    photoFallback.classList.toggle('hidden', !filename || report.foto_tersedia === true);
    photo.classList.toggle('hidden', !report.foto_tersedia);
    if (filename && report.foto_tersedia === true) {
        photo.src = `api/get_patrol_photo.php?report_id=${encodeURIComponent(report.id)}&v=${Date.now()}`;
        photo.onerror = () => {
            photo.classList.add('hidden');
            photoFallback.classList.remove('hidden');
        };
    } else {
        photo.removeAttribute('src');
    }

    const latitude = validCoordinate(report.latitude, -90, 90);
    const longitude = validCoordinate(report.longitude, -180, 180);
    document.getElementById('patrol-detail-coordinates').textContent = latitude === null || longitude === null
        ? 'Koordinat tidak tersedia atau tidak valid.'
        : `Koordinat: ${latitude}, ${longitude}`;

    const modal = document.getElementById('modal-patrol-detail');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

async function uploadPatrolPhoto() {
    const panel = document.getElementById('patrol-detail-photo-upload');
    const input = document.getElementById('patrol-photo-upload-input');
    const button = document.getElementById('patrol-photo-upload-button');
    const status = document.getElementById('patrol-photo-upload-status');
    const reportId = Number(panel?.dataset.reportId);
    const file = input?.files?.[0];
    if (!Number.isInteger(reportId) || reportId <= 0 || !file) {
        status.textContent = 'Pilih foto yang akan diunggah.';
        return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
        status.textContent = 'Gunakan foto JPG, PNG, atau WebP maksimal 5 MB.';
        return;
    }

    const report = patrolReports.find(item => Number(item.id) === reportId);
    if (report?.foto_tersedia && !window.confirm('Ganti foto bukti yang saat ini tersimpan untuk laporan ini?')) {
        return;
    }

    const formData = new FormData();
    formData.append('report_id', String(reportId));
    formData.append('photo', file);
    button.disabled = true;
    status.textContent = 'Mengunggah foto...';

    try {
        const response = await fetch('api/upload_patrol_photo.php', {
            method: 'POST',
            credentials: 'same-origin',
            body: formData
        });
        const result = await response.json();
        if (!response.ok || !result.success) {
            throw new Error(result.message || 'Foto patroli belum dapat diunggah.');
        }

        if (report) {
            report.foto = result.filename;
            report.foto_tersedia = true;
        }
        openPatrolDetail(reportId);
        status.textContent = result.message;
    } catch (error) {
        console.error('Gagal mengunggah foto patroli:', error);
        status.textContent = error.message || 'Foto patroli belum dapat diunggah.';
    } finally {
        button.disabled = false;
    }
}

function closePatrolDetail() {
    const modal = document.getElementById('modal-patrol-detail');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
}

function resetPatrolFilters() {
    ['patrol-search', 'patrol-technician', 'patrol-status', 'patrol-date-from', 'patrol-date-to'].forEach(id => {
        document.getElementById(id).value = '';
    });
    renderPatrolDashboard();
}

document.addEventListener('click', event => {
    const detailButton = event.target.closest('[data-patrol-open]');
    if (detailButton) openPatrolDetail(detailButton.dataset.patrolOpen);
});