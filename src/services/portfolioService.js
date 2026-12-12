import { firestore } from '../shared/config/firebase/firebase.config';
import { mixedMovement, hasRecordedInterest, recordedInterest } from '../utils/portfolioMovement';
import { projectPortfolioPosition } from '../utils/portfolioAnalytics';

const positions = (userId) =>
	firestore.collection('users').doc(userId).collection('portfolioPositions');

const snapshots = (userId) =>
	firestore.collection('users').doc(userId).collection('portfolioSnapshots');

const reconciliations = (userId) =>
	firestore.collection('users').doc(userId).collection('portfolioReconciliations');

export const subscribePortfolioPositions = (userId, onData, onError) =>
	positions(userId).orderBy('updatedAt', 'desc').onSnapshot(
		(res) => {
			const rows = res.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
			const orderedRows = [...rows].sort((a, b) => {
				const aOrder = Number(a.sortOrder);
				const bOrder = Number(b.sortOrder);
				const aHasOrder = Number.isFinite(aOrder);
				const bHasOrder = Number.isFinite(bOrder);

				if (aHasOrder && bHasOrder) return aOrder - bOrder;
				if (aHasOrder) return -1;
				if (bHasOrder) return 1;
				return 0;
			});

			onData(orderedRows);

			const withoutOrder = rows.filter((row) => !Number.isFinite(Number(row.sortOrder)));
			if (!withoutOrder.length) return;

			const hasPersistedOrder = rows.some((row) => Number.isFinite(Number(row.sortOrder)));
			const maxOrder = rows.reduce((max, row) => {
				const value = Number(row.sortOrder);
				return Number.isFinite(value) ? Math.max(max, value) : max;
			}, -1);

			const batch = firestore.batch();
			withoutOrder.forEach((row, index) => {
				const order = hasPersistedOrder ? maxOrder + index + 1 : rows.indexOf(row);
				batch.update(positions(userId).doc(row.id), { sortOrder: order });
			});
			batch.commit().catch((error) => console.warn('Could not initialize portfolio order', error));
		},
		onError
	);

const normalize = (data) => ({
	...data,
	balance: Number(data.balance),
	principal: Number(data.principal || data.balance || 0),
	annualRate: Number(data.annualRate || 0),
	effectiveRate: Number(data.effectiveRate || 0),
	// Bank-reported interest is informational until actually credited. Never
	// merge these values into balance, realizedEarnings or snapshot earnings.
	depositAccruedInterest: data.depositAccruedInterest == null || data.depositAccruedInterest === '' ? null : Number(data.depositAccruedInterest),
	depositTotalInterest: data.depositTotalInterest == null || data.depositTotalInterest === '' ? null : Number(data.depositTotalInterest),
	fees: Number(data.fees || 0),
	realizedEarnings: Number(data.realizedEarnings || 0),
	lastEarning: Number(data.lastEarning || 0),
	trackingMode: data.trackingMode || 'MANUAL',
	shares: data.shares === '' ? null : Number(data.shares || 0),
	nav: data.nav === '' ? null : Number(data.nav || 0),
	minimumInvestment: data.minimumInvestment === '' ? null : Number(data.minimumInvestment || 0),
	performance1D: data.performance1D === '' ? null : Number(data.performance1D || 0),
	performance1W: data.performance1W === '' ? null : Number(data.performance1W || 0),
	performance1M: data.performance1M === '' ? null : Number(data.performance1M || 0),
	performanceYTD: data.performanceYTD === '' ? null : Number(data.performanceYTD || 0),
	performance1Y: data.performance1Y === '' ? null : Number(data.performance1Y || 0),
	volatility21dAnnualized: data.volatility21dAnnualized === '' ? null : Number(data.volatility21dAnnualized || 0),
	maxInterestBearingBalance: data.maxInterestBearingBalance === '' ? null : (/^sin tope$/i.test(String(data.maxInterestBearingBalance).trim()) ? 'Sin tope' : (Number.isFinite(Number(data.maxInterestBearingBalance)) ? Number(data.maxInterestBearingBalance) : data.maxInterestBearingBalance)),
});

export const createPortfolioPosition = (userId, data) =>
	positions(userId).add({
		...normalize(data),
		sortOrder: Number.isFinite(Number(data.sortOrder)) ? Number(data.sortOrder) : Date.now(),
		lastVerifiedAt: null,
		createdAt: new Date(),
		updatedAt: new Date(),
	});

export const updatePortfolioPosition = (userId, positionId, data) =>
	positions(userId).doc(positionId).update({ ...normalize(data), updatedAt: new Date() });

export const deletePortfolioPosition = (userId, positionId) =>
	positions(userId).doc(positionId).delete();

export const reorderPortfolioPositions = async (userId, orderedPositions) => {
	const batch = firestore.batch();

	orderedPositions.forEach((position, index) => {
		batch.update(positions(userId).doc(position.id), { sortOrder: index });
	});

	return batch.commit();
};

const snapshotPayload = (position, overrides = {}, capturedAt = new Date()) => ({
		positionId: position.id,
		institution: position.institution,
		name: position.name,
		category: position.category,
		currency: position.currency,
		balance: Number(overrides.balance ?? position.balance),
		annualRate: Number(position.annualRate || 0),
		nav: overrides.nav == null ? (position.nav == null ? null : Number(position.nav)) : Number(overrides.nav),
		reportedEarnings: overrides.reportedEarnings == null ? null : Number(overrides.reportedEarnings),
		shares: position.shares == null ? null : Number(position.shares),
		expectedEarning: overrides.expectedEarning === null ? null : Number(overrides.expectedEarning || 0),
		observedEarning: Number(overrides.observedEarning || 0),
		changeType: overrides.changeType || 'unclassified',
		cashFlow: Number(overrides.cashFlow || 0),
		confirmedEarning: Number(overrides.confirmedEarning || 0),
		note: overrides.note || '',
		source: overrides.source || 'manual',
		capturedAt,
	});

export const createPortfolioSnapshot = (userId, position, overrides = {}) =>
	snapshots(userId).add(snapshotPayload(position, overrides));

const timestamp = value => value?.toDate ? value.toDate().getTime() : value == null ? null : new Date(value).getTime();
const sameValue = (a,b) => (a ?? null) === (b ?? null);
const finiteAmount = value => value != null && String(value).trim() !== '' && Number.isFinite(Number(value));
const checkClassification = (type, delta) => {
	if (!['earning','deposit','withdrawal','adjustment','unclassified','valuation','mixed'].includes(type)) throw new Error('Clasificación inválida.');
	if (type === 'earning' && delta < 0 || type === 'deposit' && delta <= 0 || type === 'withdrawal' && delta >= 0) throw new Error('La clasificación no coincide con el cambio de saldo. Revisá el movimiento.');
};
const monthForSnapshot = row => {
	const date = new Date(timestamp(row.capturedAt) ?? NaN);
	if (!Number.isFinite(date.getTime())) throw new Error('La verificación no tiene una fecha válida.');
	return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`;
};
const guardOpenSnapshotMonth = async (transaction,userId,row) => {
	const month = monthForSnapshot(row);
	const close = await transaction.get(reconciliations(userId).doc(`${row.positionId}_${month}`));
	if (close.exists) throw new Error('Este mes tiene un cierre guardado. Primero reabrí el cierre para corregirlo.');
};

export const verifyPortfolioPosition = async (userId, reviewedPosition, balance, metadata = {}) => {
	const positionRef = positions(userId).doc(reviewedPosition.id);
	const snapshotRef = snapshots(userId).doc();
	return firestore.runTransaction(async transaction => {
	const fresh = await transaction.get(positionRef);
	if (!fresh.exists) throw new Error('La posición ya no existe.');
	const position = { ...fresh.data(), id: reviewedPosition.id };
	const reviewedFields = ['balance','currency','annualRate','trackingMode','category','shares','nav','realizedEarnings','lastEarning'];
	if (reviewedFields.some(key=>!sameValue(position[key],reviewedPosition[key])) || timestamp(position.updatedAt)!==timestamp(reviewedPosition.updatedAt)) throw new Error('La posición cambió. Cerrá y volvé a abrir la verificación.');
	const now = new Date();
	const previousBalance = Number(position.balance || 0);
	const isNav = position.trackingMode === 'NAV' || position.category === 'FCI';
	const navValue = metadata.nav === '' || metadata.nav == null ? null : Number(metadata.nav);
	const shares = position.shares == null || position.shares === '' ? null : Number(position.shares);
	const canCalculateNavValuation =
		isNav &&
		Number.isFinite(navValue) &&
		navValue > 0 &&
		Number.isFinite(shares) &&
		shares > 0;
	const nextBalance = canCalculateNavValuation ? shares * navValue : Number(balance);

	if (!Number.isFinite(nextBalance) || nextBalance < 0) {
		throw new Error('La valuación ingresada no es válida.');
	}
	if (isNav && (!Number.isFinite(navValue) || navValue <= 0)) {
		throw new Error('Ingresá un valor de cuotaparte válido.');
	}

	const observedEarning = nextBalance - previousBalance;
	const changeType = isNav ? 'valuation' : (metadata.changeType || 'unclassified');
	const previousReportedEarnings = Number(position.realizedEarnings || 0);
	const reportedEarnings =
		isNav && metadata.reportedEarnings !== '' && metadata.reportedEarnings != null
			? Number(metadata.reportedEarnings)
			: null;

	if (isNav && reportedEarnings != null && !Number.isFinite(reportedEarnings)) {
		throw new Error('Ingresá un valor válido para lo ganado informado.');
	}

	checkClassification(changeType, observedEarning);
	if (!isNav && changeType === 'valuation') throw new Error('La valuación requiere evidencia de NAV.');
	const mixed = changeType === 'mixed' ? mixedMovement(observedEarning,metadata.mixedCashFlow,metadata.mixedInterest) : null;
	if (changeType === 'mixed' && !mixed) throw new Error('Ingresá capital con signo e intereses positivos que sumen el cambio de saldo.');
	const confirmedEarning = mixed ? mixed.confirmedEarning : changeType === 'earning' ? observedEarning : 0;
	const cashFlow = mixed ? mixed.cashFlow : changeType === 'deposit' ? Math.max(observedEarning, 0) : changeType === 'withdrawal' ? Math.min(observedEarning, 0) : 0;
	const expectedEarning = !isNav && position.trackingMode === 'DAILY_RATE'
		? projectPortfolioPosition(position,1,now).grossInterest
		: null;

	const snapshot = snapshotPayload(position, {
		balance: nextBalance,
		expectedEarning,
		observedEarning,
		source: isNav ? 'nav-verification' : 'verification',
		changeType,
		confirmedEarning,
		cashFlow,
		note: metadata.note || '',
		nav: navValue,
		reportedEarnings,
	}, now);

	const positionUpdate = {
		balance: nextBalance,
		lastEarning: isNav
			? (reportedEarnings == null ? Number(position.lastEarning || 0) : reportedEarnings - previousReportedEarnings)
			: confirmedEarning,
		...(!isNav && (changeType === 'earning' || changeType === 'mixed') ? { realizedEarnings: previousReportedEarnings + confirmedEarning } : {}),
		...(isNav && reportedEarnings != null ? { realizedEarnings: reportedEarnings } : {}),
		...(isNav ? { nav: navValue, navDate: now.toISOString().slice(0, 10) } : {}),
		lastVerifiedAt: now,
		updatedAt: now,
	};
	transaction.set(snapshotRef, snapshot);
	transaction.update(positionRef, positionUpdate);
	});
};

export const subscribePortfolioSnapshots = (userId, onData, onError) =>
	snapshots(userId).orderBy('capturedAt', 'asc').onSnapshot(
		(res) => onData(res.docs.map((doc) => ({ id: doc.id, ...doc.data() }))),
		onError
	);


export const updatePortfolioSnapshot = (userId, snapshotId, data) => {
	const ref = snapshots(userId).doc(snapshotId);
	return firestore.runTransaction(async transaction => {
		const fresh = await transaction.get(ref);
		if (!fresh.exists) throw new Error('La verificación ya no existe.');
		const row = fresh.data();
		const original = data.reviewedSnapshot;
		if (original && (['positionId','balance','observedEarning','changeType','cashFlow','confirmedEarning','note'].some(key=>!sameValue(row[key],original[key])) || timestamp(row.updatedAt)!==timestamp(original.updatedAt) || timestamp(row.capturedAt)!==timestamp(original.capturedAt))) throw new Error('La verificación cambió. Cerrá y volvé a abrir la revisión.');
		const type = data.changeType || 'unclassified';
		const mixed = type === 'mixed' ? mixedMovement(row.observedEarning,data.mixedCashFlow,data.mixedInterest) : null;
		if (type === 'mixed' && !mixed) throw new Error('Ingresá capital con signo e intereses positivos que sumen el cambio de saldo.');
		const changed = type !== (row.changeType || 'unclassified') || Boolean(mixed && (mixed.cashFlow !== row.cashFlow || mixed.confirmedEarning !== row.confirmedEarning));
		const correctTotal = data.correctAccumulated === true;
		const positionRef = positions(userId).doc(row.positionId);
		const positionDoc = await transaction.get(positionRef);
		if (!positionDoc.exists) throw new Error('La posición ya no existe.');
		const position = positionDoc.data();
		const isNav = position.category === 'FCI' || position.trackingMode === 'NAV';
		if (isNav && (changed || correctTotal)) throw new Error('Las valuaciones NAV solo permiten editar la nota.');
		if (changed || correctTotal) await guardOpenSnapshotMonth(transaction,userId,row);
		const patch = { note: data.note || '', updatedAt: new Date() };
		if (changed) {
			if (!finiteAmount(row.observedEarning)) throw new Error('Falta el cambio observado.');
			const delta = Number(row.observedEarning);
			checkClassification(type,delta);
			if (type === 'valuation') throw new Error('La valuación requiere evidencia de NAV.');
			Object.assign(patch,{changeType:type, confirmedEarning:mixed?mixed.confirmedEarning:type==='earning'?delta:0,cashFlow:mixed?mixed.cashFlow:['deposit','withdrawal'].includes(type)?delta:0});
		}
		if (correctTotal) {
			if (!original || !finiteAmount(data.correctedAccumulated) || !String(data.correctionReason || '').trim()) throw new Error('Ingresá el acumulado corregido y el motivo de la revisión.');
			if (!sameValue(position.realizedEarnings,data.reviewedAccumulated)) throw new Error('El acumulado cambió. Volvé a abrir la revisión.');
			const previous = position.realizedEarnings;
			const next = Number(data.correctedAccumulated);
			const reason = String(data.correctionReason).trim();
			patch.note = [patch.note, 'Corrección manual de acumulado: '+(previous ?? 'N/D')+' → '+next+' '+position.currency+'. Motivo: '+reason].filter(Boolean).join('\n');
			transaction.update(positionRef,{realizedEarnings:next,updatedAt:patch.updatedAt});
		}
		transaction.update(ref,patch);
	});
};

export const deletePortfolioSnapshot = (userId, snapshotId) => {
	const ref = snapshots(userId).doc(snapshotId);
	return firestore.runTransaction(async transaction => {
		const fresh = await transaction.get(ref);
		if (!fresh.exists) throw new Error('La verificación ya no existe.');
		await guardOpenSnapshotMonth(transaction,userId,fresh.data());
		transaction.delete(ref);
	});
};


export const subscribePortfolioReconciliations = (userId, onData, onError) =>
	reconciliations(userId).orderBy('month', 'desc').onSnapshot(
		(res) => onData(res.docs.map((doc) => ({ id: doc.id, ...doc.data() }))),
		onError
	);

// Cierres y registros corresponden a meses finalizados. Un mes en curso
// todavía puede recibir nuevas verificaciones de rendimiento.
export const isCompletedPortfolioMonth = (month, today = new Date()) => {
	if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(month))) return false;
	const currentMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
	return month < currentMonth;
};

export const savePortfolioReconciliation = (userId, position, month, snapshotRows, { createOnly = false } = {}) => {
	if (!isCompletedPortfolioMonth(month)) throw new Error('Esperá a que termine el mes para cerrarlo.');
	const earningRows = snapshotRows.filter(hasRecordedInterest);
	const amount = earningRows.reduce((sum, row) => sum + recordedInterest(row), 0);
	const snapshotIds = earningRows.map((row) => row.id).sort();
	const id = `${position.id}_${month}`;
	const reconciliationRef = reconciliations(userId).doc(id);
	return firestore.runTransaction(async (transaction) => {
		const existing = await transaction.get(reconciliationRef);
		const previous = existing.exists ? existing.data() : null;
		if (previous?.transactionId) {
			throw new Error('Este mes ya está registrado. Primero reabrí el cierre para corregirlo.');
		}
		if (createOnly && previous) throw new Error('Este cierre ya existe. Actualizá la lista.');
		transaction.set(reconciliationRef, {
			positionId: position.id,
			institution: position.institution,
			name: position.name,
			currency: position.currency,
			month,
			amount,
			snapshotIds,
			verificationCount: earningRows.length,
			status: 'pending_transaction',
			transactionId: null,
			registeredAt: null,
			updatedAt: new Date(),
			createdAt: previous?.createdAt || new Date(),
		}, { merge: true });
	});
};

// Revertir el cierre no elimina verificaciones ni modifica el saldo de Portfolio.
// Firestore revierte de manera atómica el ingreso automático y la conciliación;
// nunca se elimina una transacción manual o vinculada a otro cierre.
export const reopenPortfolioReconciliation = (userId, reconciliation) => {
	if (!userId || !reconciliation?.id) throw new Error('No se encontró el cierre a reabrir.');
	const reconciliationRef = reconciliations(userId).doc(reconciliation.id);
	return firestore.runTransaction(async (transaction) => {
		const current = await transaction.get(reconciliationRef);
		if (!current.exists) return { alreadyReopened: true, removedTransaction: false };
		const data = current.data();
		if (data.positionId !== reconciliation.positionId || data.month !== reconciliation.month) {
			throw new Error('El cierre cambió. Actualizá la página antes de reabrirlo.');
		}
		let expenseRef = null;
		let expenseExists = false;
		if (data.transactionId) {
			expenseRef = firestore.collection('users').doc(userId).collection('expenses').doc(data.transactionId);
			const expense = await transaction.get(expenseRef);
			if (expense.exists) {
				const linked = expense.data();
				if (linked.importSource !== 'portfolio-reconciliation' ||
					linked.portfolioReconciliationId !== reconciliation.id ||
					linked.portfolioPositionId !== data.positionId ||
					linked.portfolioPeriod !== data.month ||
					linked.category !== 'Ingreso divisas' ||
					Number(linked.currencyQuantity) !== Number(data.amount)) {
					throw new Error('El ingreso vinculado fue modificado. Revisalo en Transacciones antes de reabrir.');
				}
				expenseExists = true;
			}
		}
		if (expenseExists) transaction.delete(expenseRef);
		transaction.delete(reconciliationRef);
		return { alreadyReopened: false, removedTransaction: expenseExists };
	});
};

export const registerReconciliationTransaction = async (userId, reconciliation, { requireReviewedAmount = false } = {}) => {
	const reconciliationRef = reconciliations(userId).doc(reconciliation.id);
	return firestore.runTransaction(async (transaction) => {
		const fresh = await transaction.get(reconciliationRef);
		if (!fresh.exists) throw new Error('El cierre mensual ya no existe.');
		const data = fresh.data();
		if (data.transactionId) return { transactionId: data.transactionId, alreadyRegistered: true };
		if (requireReviewedAmount && (Number(data.amount)!==Number(reconciliation.amount) || data.currency!==reconciliation.currency || data.month!==reconciliation.month || data.positionId!==reconciliation.positionId)) throw new Error('El cierre cambió. Actualizá la lista.');
		if (!isCompletedPortfolioMonth(data.month)) throw new Error('Esperá a que termine el mes para registrar su rendimiento.');
		if (!Number.isFinite(Number(data.amount)) || Number(data.amount) <= 0) throw new Error('El cierre no tiene un rendimiento positivo para registrar.');
		const expenseRef = firestore.collection('users').doc(userId).collection('expenses').doc();
		const selectedDate = `${data.month}-01`;
		transaction.set(expenseRef, {
			date: new Date(),
			expenseName: `Rendimiento ${data.institution || data.name || 'Portfolio'}`,
			comment: `Rendimiento de ${data.name || data.institution || 'Portfolio'} correspondiente a ${data.month}`,
			category: 'Ingreso divisas',
			selectedDate,
			currencyQuantity: Number(data.amount),
			portfolioPositionId: data.positionId,
			portfolioReconciliationId: reconciliation.id,
			portfolioPeriod: data.month,
			portfolioCurrency: data.currency || 'USD',
			importSource: 'portfolio-reconciliation',
		});
		transaction.update(reconciliationRef, { status: 'registered', transactionId: expenseRef.id, registeredAt: new Date(), updatedAt: new Date() });
		return { transactionId: expenseRef.id, alreadyRegistered: false };
	});
};

// Read only on demand; do not use cached/offline valuations for financial closing.
export async function loadPortfolioBulkCloseData(userId) {
 if (!userId) throw new Error('Sesión inválida.');
 const sources = [positions(userId), snapshots(userId), reconciliations(userId)];
 const [p,s,r] = await Promise.all(sources.map(ref=>ref.get({source:'server'})));
 const rows = result => result.docs.map(doc=>({...doc.data(),id:doc.id}));
 return {positions:rows(p),snapshots:rows(s),reconciliations:rows(r)};
}
