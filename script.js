// Utility for formatting currency to IDR
const formatRupiah = (number) => {
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: 0
    }).format(number);
};

// Utility for formatting date
const formatDate = (dateString) => {
    const options = { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute:'2-digit' };
    return new Date(dateString).toLocaleDateString('id-ID', options);
};

// State Management
const defaultWallets = [
    {
        id: 'wallet-' + Date.now(),
        name: 'Uang Tunai',
        balance: 0
    }
];

let wallets = JSON.parse(localStorage.getItem('wallets')) || [...defaultWallets];
let transactions = JSON.parse(localStorage.getItem('transactions')) || [];

// Feature: Data Expiry (Delete transactions older than 7 days)
const cleanOldTransactions = () => {
    const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
    const now = new Date().getTime();
    
    const initialLength = transactions.length;
    transactions = transactions.filter(trx => {
        const trxTime = new Date(trx.date).getTime();
        return (now - trxTime) <= SEVEN_DAYS_MS;
    });

    if (transactions.length !== initialLength) {
        saveData(); // Save if something was deleted
    }
};

// Save to Local Storage
const saveData = () => {
    localStorage.setItem('wallets', JSON.stringify(wallets));
    localStorage.setItem('transactions', JSON.stringify(transactions));
};

// Clean on load
cleanOldTransactions();

// DOM Elements
const totalBalanceEl = document.getElementById('total-balance');
const walletsGrid = document.getElementById('wallets-grid');
const walletSelect = document.getElementById('wallet-select');
const historyBody = document.getElementById('history-body');

const transactionForm = document.getElementById('transaction-form');
const walletModal = document.getElementById('wallet-modal');
const addWalletBtn = document.getElementById('add-wallet-btn');
const closeModalBtn = document.getElementById('close-modal-btn');
const walletForm = document.getElementById('wallet-form');

const searchHistoryInput = document.getElementById('search-history');
const resetDataBtn = document.getElementById('reset-data-btn');

// Delete Wallet Modal Elements
const deleteWalletModal = document.getElementById('delete-wallet-modal');
const confirmDeleteWalletBtn = document.getElementById('confirm-delete-wallet-btn');
const cancelDeleteWalletBtn = document.getElementById('cancel-delete-wallet-btn');
const deleteWalletNameDisplay = document.getElementById('delete-wallet-name-display');
let walletToDelete = null;

// Update UI Functions
const updateDashboard = () => {
    // Calculate Total Balance
    const totalBalance = wallets.reduce((acc, wallet) => acc + wallet.balance, 0);
    totalBalanceEl.textContent = formatRupiah(totalBalance);

    const ONE_DAY_MS = 24 * 60 * 60 * 1000;
    const now = new Date().getTime();

    // Calculate Global Daily Stats
    let totalDailyIncome = 0;
    let totalDailyExpense = 0;
    const todayStringGlobal = new Date().toDateString();

    transactions.forEach(trx => {
        const trxDateString = new Date(trx.date).toDateString();
        if (trxDateString === todayStringGlobal) {
            if (trx.type === 'income') totalDailyIncome += trx.amount;
            else totalDailyExpense += trx.amount;
        }
    });

    const todayIncomeEl = document.getElementById('today-income');
    const todayExpenseEl = document.getElementById('today-expense');
    if (todayIncomeEl) todayIncomeEl.textContent = formatRupiah(totalDailyIncome);
    if (todayExpenseEl) todayExpenseEl.textContent = formatRupiah(totalDailyExpense);

    // Render Wallets
    walletsGrid.innerHTML = '';
    walletSelect.innerHTML = '';
    
    wallets.forEach(wallet => {
        // Feature: 1-Day Wallet Stats Calculation
        let dailyIncome = 0;
        let dailyExpense = 0;
        const todayString = new Date().toDateString();
        
        transactions.forEach(trx => {
            if (trx.walletId === wallet.id) {
                const trxDateString = new Date(trx.date).toDateString();
                if (trxDateString === todayString) {
                    if (trx.type === 'income') dailyIncome += trx.amount;
                    else dailyExpense += trx.amount;
                }
            }
        });

        // Create Wallet Card
        const card = document.createElement('div');
        card.className = 'wallet-card';
        card.innerHTML = `
            <div class="wallet-name">${wallet.name}</div>
            <div class="wallet-balance">${formatRupiah(wallet.balance)}</div>
            <div class="wallet-stats">
                <div>
                    <span class="text-secondary">Masuk:</span> 
                    <span class="stat-income">${formatRupiah(dailyIncome)}</span>
                </div>
                <div>
                    <span class="text-secondary">Keluar:</span> 
                    <span class="stat-expense">${formatRupiah(dailyExpense)}</span>
                </div>
            </div>
            <button class="delete-wallet-btn" title="Hapus Lokasi Saldo">&times;</button>
        `;

        // Handle delete wallet
        const deleteBtn = card.querySelector('.delete-wallet-btn');
        deleteBtn.addEventListener('click', () => {
            if (wallets.length === 1) {
                alert('Anda harus memiliki setidaknya satu lokasi saldo.');
                return;
            }
            walletToDelete = wallet;
            deleteWalletNameDisplay.textContent = wallet.name;
            deleteWalletModal.classList.remove('hidden');
        });

        walletsGrid.appendChild(card);

        // Add to Select Dropdown
        const option = document.createElement('option');
        option.value = wallet.id;
        option.textContent = wallet.name;
        walletSelect.appendChild(option);
    });

    // Render History
    historyBody.innerHTML = '';
    
    const searchTerm = searchHistoryInput.value.toLowerCase().trim();
    
    // Filter history by search term
    let filteredTransactions = transactions;
    if (searchTerm !== '') {
        filteredTransactions = transactions.filter(trx => 
            trx.walletName.toLowerCase().includes(searchTerm)
        );
    }

    if (filteredTransactions.length === 0) {
        historyBody.innerHTML = `<tr><td colspan="4" class="empty-state">Belum ada transaksi</td></tr>`;
        return;
    }

    // Sort transactions by date (newest first)
    const sortedTransactions = [...filteredTransactions].sort((a, b) => new Date(b.date) - new Date(a.date));

    sortedTransactions.forEach(trx => {
        const tr = document.createElement('tr');
        const isIncome = trx.type === 'income';
        const amountClass = isIncome ? 'amount-income' : 'amount-expense';
        const sign = isIncome ? '+' : '-';
        
        tr.innerHTML = `
            <td data-label="Tanggal">${formatDate(trx.date)}</td>
            <td data-label="Keterangan">${trx.description}</td>
            <td data-label="Lokasi Saldo"><span class="badge">${trx.walletName}</span></td>
            <td data-label="Jumlah" class="text-right ${amountClass}">${sign} ${formatRupiah(trx.amount)}</td>
        `;
        historyBody.appendChild(tr);
    });
};

// Event Listeners

// Search Feature
searchHistoryInput.addEventListener('input', () => {
    updateDashboard(); // Re-render history on typing
});

// Reset Feature (Modal)
const resetModal = document.getElementById('reset-modal');
const confirmResetBtn = document.getElementById('confirm-reset-btn');
const cancelResetBtn = document.getElementById('cancel-reset-btn');

resetDataBtn.addEventListener('click', () => {
    resetModal.classList.remove('hidden');
});

cancelResetBtn.addEventListener('click', () => {
    resetModal.classList.add('hidden');
});

confirmResetBtn.addEventListener('click', () => {
    transactions = [];
    searchHistoryInput.value = '';
    saveData();
    updateDashboard();
    resetModal.classList.add('hidden');
    // Optional: alert('Semua riwayat transaksi berhasil dihapus.');
});

resetModal.addEventListener('click', (e) => {
    if (e.target === resetModal) {
        resetModal.classList.add('hidden');
    }
});

// Handle Transaction Submission
transactionForm.addEventListener('submit', (e) => {
    e.preventDefault();

    const type = document.querySelector('input[name="transaction-type"]:checked').value;
    const amount = parseFloat(document.getElementById('amount').value);
    const walletId = document.getElementById('wallet-select').value;
    const description = document.getElementById('description').value;
    
    if (isNaN(amount) || amount <= 0) {
        alert('Masukkan jumlah yang valid!');
        return;
    }

    // Find the wallet
    const walletIndex = wallets.findIndex(w => w.id === walletId);
    if (walletIndex === -1) return;

    // Update Wallet Balances
    if (type === 'income') {
        wallets[walletIndex].balance += amount;
    } else {
        if (wallets[walletIndex].balance < amount) {
            const proceed = confirm(`Saldo ${wallets[walletIndex].name} tidak mencukupi. Lanjutkan transaksi?`);
            if (!proceed) return;
        }
        wallets[walletIndex].balance -= amount;
    }

    // Create Transaction Record
    const newTransaction = {
        id: 'trx-' + Date.now(),
        type,
        amount,
        walletId,
        walletName: wallets[walletIndex].name,
        description,
        date: new Date().toISOString()
    };

    transactions.push(newTransaction);
    
    // Save and Update UI
    saveData();
    updateDashboard();
    
    // Reset Form
    transactionForm.reset();
    document.getElementById('type-income').checked = true;
});

// Modal Actions
addWalletBtn.addEventListener('click', () => {
    walletModal.classList.remove('hidden');
});

closeModalBtn.addEventListener('click', () => {
    walletModal.classList.add('hidden');
    walletForm.reset();
});

// Close modal if clicked outside
walletModal.addEventListener('click', (e) => {
    if (e.target === walletModal) {
        walletModal.classList.add('hidden');
        walletForm.reset();
    }
});

// Handle Wallet Addition
walletForm.addEventListener('submit', (e) => {
    e.preventDefault();
    
    const name = document.getElementById('new-wallet-name').value.trim();
    const initialBalance = parseFloat(document.getElementById('initial-balance').value) || 0;
    
    if (!name) return;

    const newWallet = {
        id: 'wallet-' + Date.now(),
        name,
        balance: initialBalance
    };
    
    wallets.push(newWallet);
    
    if (initialBalance > 0) {
        transactions.push({
            id: 'trx-' + Date.now(),
            type: 'income',
            amount: initialBalance,
            walletId: newWallet.id,
            walletName: newWallet.name,
            description: 'Saldo Awal',
            date: new Date().toISOString()
        });
    }
    
    saveData();
    updateDashboard();
    
    walletModal.classList.add('hidden');
    walletForm.reset();
});

// Delete Wallet Modal Actions
cancelDeleteWalletBtn.addEventListener('click', () => {
    deleteWalletModal.classList.add('hidden');
    walletToDelete = null;
});

confirmDeleteWalletBtn.addEventListener('click', () => {
    if (walletToDelete) {
        wallets = wallets.filter(w => w.id !== walletToDelete.id);
        transactions = transactions.filter(t => t.walletId !== walletToDelete.id);
        saveData();
        updateDashboard();
        deleteWalletModal.classList.add('hidden');
        walletToDelete = null;
    }
});

deleteWalletModal.addEventListener('click', (e) => {
    if (e.target === deleteWalletModal) {
        deleteWalletModal.classList.add('hidden');
        walletToDelete = null;
    }
});

// What's New Feature
const currentAppVersion = '1.1.0';
const whatsNewModal = document.getElementById('whats-new-modal');
const closeWhatsNewBtn = document.getElementById('close-whats-new-btn');

const checkWhatsNew = () => {
    const hasSeenVersion = localStorage.getItem(`seen_version_${currentAppVersion}`);
    if (!hasSeenVersion) {
        whatsNewModal.classList.remove('hidden');
    }
};

closeWhatsNewBtn.addEventListener('click', () => {
    whatsNewModal.classList.add('hidden');
    localStorage.setItem(`seen_version_${currentAppVersion}`, 'true');
});

// Initial Render
updateDashboard();
checkWhatsNew();
