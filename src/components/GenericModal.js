import { AnimatePresence, motion } from 'framer-motion';
import React, { useEffect, useRef, useState } from 'react';
import { IoMdClose } from 'react-icons/io';

// Only mounted, open GenericModals participate in the focus and scroll lock stack.
const modalStack = [];
let originalOverflow = '';
const topModal = () => modalStack[modalStack.length - 1];

function focusableControls(dialog) {
 return Array.from(dialog.querySelectorAll(
  'a[href], button, input:not([type="hidden"]), select, textarea, summary, [tabindex], [contenteditable="true"]'
 )).filter(element => {
  if (element.matches(':disabled') || (element.tabIndex < 0 && (element.hasAttribute('tabindex') || !element.matches('summary, [contenteditable="true"]'))) || element.closest('[hidden], [inert], [aria-hidden="true"]')) return false;
  for (let ancestor = element; ancestor && ancestor !== dialog; ancestor = ancestor.parentElement) {
   const style = window.getComputedStyle(ancestor);
   if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse') return false;
   if (ancestor.tagName === 'DETAILS' && !ancestor.open) {
    const summary = Array.from(ancestor.children).find(child => child.tagName === 'SUMMARY');
    if (!summary?.contains(element)) return false;
   }
  }
  return true;
 });
}

// A keyboard shrinks the visual viewport but may leave a fixed layout viewport unchanged.
export function modalKeyboardLayout(viewport, baseline) {
 if (!viewport || !Number.isFinite(viewport.height) || viewport.height <= 0 || (viewport.scale || 1) > 1.05 || baseline - viewport.height < 120) return null;
 return { top: Math.max(0, Math.round(viewport.offsetTop || 0)), height: Math.round(viewport.height) };
}

const GenericModal = ({ show, component: Component, closeModal, dialogLabel, mobileFullScreen = false, compact = false, closeDisabled = false, ...props }) => {
	const compactLayout = compact && !mobileFullScreen;
	const content = React.isValidElement(Component) ? Component : <Component {...props} />;
	const dialogRef = useRef(null);
	const closeHandlerRef = useRef(closeModal);
	const [keyboardLayout, setKeyboardLayout] = useState(null);
	useEffect(() => { closeHandlerRef.current = closeDisabled ? undefined : closeModal; }, [closeModal, closeDisabled]);

	useEffect(() => {
		if (!show) return undefined;
		const dialog = dialogRef.current;
		if (!dialog) return undefined;
		const previousFocus = document.activeElement;
		const entry = { dialog, previousFocus };
		if (!modalStack.length) originalOverflow = document.body.style.overflow;
		modalStack.push(entry);
		document.body.style.overflow = 'hidden';

		const focusInside = () => (focusableControls(dialog)[0] || dialog).focus();
		focusInside();

		const handleModalKeydown = (event) => {
			if (topModal() !== entry) return;
			if (event.key === 'Escape') {
				event.preventDefault();
				event.stopPropagation();
				closeHandlerRef.current?.();
				return;
			}
			if (event.key !== 'Tab') return;
			const focusable = focusableControls(dialog);
			if (!focusable.length) {
				event.preventDefault();
				dialog.focus();
				return;
			}
			const first = focusable[0], last = focusable[focusable.length - 1];
			const current = document.activeElement;
			if (event.shiftKey && (current === first || !focusable.includes(current))) {
				event.preventDefault();
				last.focus();
			} else if (!event.shiftKey && (current === last || !focusable.includes(current))) {
				event.preventDefault();
				first.focus();
			}
		};
		const containFocus = event => {
			if (topModal() === entry && !dialog.contains(event.target)) focusInside();
		};
		document.addEventListener('keydown', handleModalKeydown);
		document.addEventListener('focusin', containFocus);
		return () => {
			document.removeEventListener('keydown', handleModalKeydown);
			document.removeEventListener('focusin', containFocus);
			const wasTop = topModal() === entry;
			const index = modalStack.indexOf(entry);
			if (index >= 0) modalStack.splice(index, 1);
			const next = topModal();
			// Keep the original trigger if an underlying modal closes out of order.
			for (const other of modalStack) {
				if (dialog.contains(other.previousFocus)) other.previousFocus = entry.previousFocus;
			}
			if (!next) document.body.style.overflow = originalOverflow;
			if (!wasTop) return;
			const target = entry.previousFocus;
			if (target?.isConnected && !target.matches(':disabled') && (!next || next.dialog.contains(target))) target.focus();
			else if (next) (focusableControls(next.dialog)[0] || next.dialog).focus();
		};
	}, [show]);

	useEffect(() => {
		if (!show) { setKeyboardLayout(null); return undefined; }
		const viewport = window.visualViewport;
		if (!viewport) return undefined;
		let width = window.innerWidth;
		let baseline = Math.max(window.innerHeight, viewport.height);
		const update = () => {
			if (window.innerWidth !== width) {
				width = window.innerWidth;
				baseline = Math.max(window.innerHeight, viewport.height);
			}
			baseline = Math.max(baseline, window.innerHeight, viewport.height);
			const next = modalKeyboardLayout(viewport, baseline);
			setKeyboardLayout(previous => previous?.top === next?.top && previous?.height === next?.height ? previous : next);
		};
		update();
		viewport.addEventListener('resize', update);
		viewport.addEventListener('scroll', update);
		window.addEventListener('resize', update);
		return () => {
			viewport.removeEventListener('resize', update);
			viewport.removeEventListener('scroll', update);
			window.removeEventListener('resize', update);
		};
	}, [show]);

	return (
		<AnimatePresence>
			{show && (
				<motion.div
					style={keyboardLayout ? { top: keyboardLayout.top, height: keyboardLayout.height, bottom: 'auto' } : undefined}
					className={'fixed inset-0 z-[90] overflow-hidden overscroll-contain '+(mobileFullScreen || compactLayout?'p-0 sm:p-6':'p-2 sm:p-6')}
					initial={{ opacity: 0 }}
					animate={{ opacity: 1 }}
					exit={{ opacity: 0 }}
					transition={{ duration: 0.2 }}
				>
					<button
						type='button'
						className='fixed inset-0 cursor-default bg-slate-950/70 backdrop-blur-[1px]'
						onClick={closeModal}
						disabled={closeDisabled}
						aria-label='Cerrar modal'
						tabIndex={-1}
					/>

					<div className={'relative flex h-full min-h-0 justify-center '+(compactLayout?'items-end sm:items-center':'items-center')}>
						<motion.div
							ref={dialogRef}
							role='dialog'
							tabIndex={-1}
							aria-modal='true'
							aria-label={dialogLabel}
							style={keyboardLayout ? { maxHeight: '100%', ...(mobileFullScreen ? { height: '100%' } : {}) } : undefined}
							className={'relative flex w-full max-w-2xl flex-col overflow-hidden border border-violet-500/70 bg-white text-slate-900 shadow-2xl dark:bg-slate-900 dark:text-white sm:max-h-[calc(100dvh-3rem)] '+(mobileFullScreen?'h-[100dvh] max-h-[100dvh] rounded-none sm:h-auto sm:rounded-2xl':compactLayout?'h-auto max-h-[90dvh] rounded-t-2xl border-b-0 sm:rounded-2xl sm:border-b':'h-auto max-h-[calc(100svh-1rem)] rounded-2xl')}
							initial={{ opacity: 0, y: 24, scale: 0.98 }}
							animate={{ opacity: 1, y: 0, scale: 1 }}
							exit={{ opacity: 0, y: 24, scale: 0.98 }}
							transition={{ duration: 0.2 }}
						>
							<div className='absolute right-3 top-3 z-20'>
								<button
									type='button'
									className='inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white/95 text-slate-600 shadow-sm transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500 dark:border-slate-700 dark:bg-slate-800/95 dark:text-white dark:hover:bg-slate-700'
									onClick={closeModal}
									disabled={closeDisabled}
									aria-label='Cerrar'
								>
									<IoMdClose size={22} />
								</button>
							</div>

							<div
								className='min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-4 pt-16 scroll-pt-16 sm:px-6'
								style={{
									WebkitOverflowScrolling: 'touch',
									paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))',
									scrollbarGutter: 'stable',
								}}
							>
								{content}
							</div>
						</motion.div>
					</div>
				</motion.div>
			)}
		</AnimatePresence>
	);
};

export default GenericModal;
