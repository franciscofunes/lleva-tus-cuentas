import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { getPopoverMotion, getPopoverTap, popoverTapTransition } from '../shared/animations/popoverMotion';
import {
	AiOutlineFund,
	AiOutlineUnorderedList,
	AiOutlineUser,
} from 'react-icons/ai';
import { MdOutlineExitToApp } from 'react-icons/md';
import { FiCreditCard, FiBell } from 'react-icons/fi';
import { RiLockPasswordFill } from 'react-icons/ri';
import { NavLink } from 'react-router-dom';
import { useSessionLock } from './SessionLockContext';

const itemClass = ({ isActive }) =>
	[
		'flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors',
		isActive
			? 'bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300'
			: 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800',
	].join(' ');

const AvatarDropdown = ({ user, handleLogout }) => {
	const [showDropdown, setShowDropdown] = useState(false);
	const [confirmLock,setConfirmLock]=useState(false);
	const sessionLock=useSessionLock();
	const dropdownRef = useRef(null);
	const prefersReducedMotion = useReducedMotion();

	const closeDropdown = () => {setShowDropdown(false);setConfirmLock(false);};

	useEffect(() => {
		const handleOutsideClick = (event) => {
			if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
				closeDropdown();
			}
		};

		const handleEscape = (event) => {
			if (event.key === 'Escape') closeDropdown();
		};

		document.addEventListener('pointerdown', handleOutsideClick);
		document.addEventListener('keydown', handleEscape);

		return () => {
			document.removeEventListener('pointerdown', handleOutsideClick);
			document.removeEventListener('keydown', handleEscape);
		};
	}, []);

	const photoUrl = user?.providerData?.find((provider) => provider?.photoURL)?.photoURL;
	const displayName =
		user?.displayName ||
		user?.providerData?.find((provider) => provider?.displayName)?.displayName ||
		'Mi cuenta';
	const email = user?.email || user?.providerData?.find((provider) => provider?.email)?.email;
	const initial = (displayName || email || 'U').trim().charAt(0).toUpperCase();
	const canResetPassword = user?.providerData?.some(
		(provider) => provider?.providerId === 'password'
	);

	return (
		<div className='relative inline-block text-left' ref={dropdownRef}>
			<motion.button
				whileTap={getPopoverTap(prefersReducedMotion)}
				transition={popoverTapTransition}
				type='button'
				className='inline-flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100 text-sm font-extrabold text-slate-700 shadow-sm transition hover:border-purple-400 focus:outline-none focus:ring-2 focus:ring-purple-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white'
				onClick={() => setShowDropdown((value) => !value)}
				aria-haspopup='menu'
				aria-expanded={showDropdown}
				aria-label='Abrir menú de cuenta'
			>
				{photoUrl ? (
					<img
						className='h-full w-full object-cover'
						src={photoUrl}
						alt=''
						referrerPolicy='no-referrer'
					/>
				) : (
					<span aria-hidden='true'>{initial}</span>
				)}
			</motion.button>

			<AnimatePresence>
			{showDropdown && (
				<motion.div
					{...getPopoverMotion(prefersReducedMotion)}
					className='fixed right-3 top-[4.75rem] z-[100] w-[min(20rem,calc(100vw-1.5rem))] rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl dark:border-slate-700 dark:bg-slate-900 sm:absolute sm:right-0 sm:top-auto sm:mt-2 sm:w-72'
					role='menu'
					aria-label='Menú de cuenta'
				>
					<div className='border-b border-slate-200 px-3 py-3 dark:border-slate-700'>
						<p className='truncate text-sm font-extrabold text-slate-900 dark:text-white'>
							{displayName}
						</p>
						{email && (
							<p className='mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400'>
								{email}
							</p>
						)}
					</div>

					<div className='mt-2 space-y-1 lg:hidden'>
						<NavLink className={itemClass} role='menuitem' to='/organizacion' onClick={closeDropdown}><span>Mi organización</span><AiOutlineUnorderedList className='text-lg'/></NavLink>
						<NavLink
							className={itemClass}
							role='menuitem'
							to='/transacciones'
							onClick={closeDropdown}
						>
							<span>Transacciones</span>
							<AiOutlineUnorderedList className='text-lg' />
						</NavLink>
						<NavLink
							className={itemClass}
							role='menuitem'
							to='/portfolio'
							onClick={closeDropdown}
						>
							<span>Portfolio</span>
							<AiOutlineFund className='text-lg' />
						</NavLink>
						<NavLink className={itemClass} role='menuitem' to='/bancos' onClick={closeDropdown}>
							<span>Bancos y tarjetas</span><FiCreditCard className='text-lg'/>
						</NavLink>
					</div>

					<div className='my-2 border-t border-slate-200 dark:border-slate-700 lg:mt-0' />

					<div className='space-y-1'>
						<NavLink
							className={itemClass}
							role='menuitem'
							to='/subscripcion'
							onClick={closeDropdown}
						>
							<span>Plan y suscripción</span>
							<AiOutlineUser className='text-lg' />
						</NavLink>

						<NavLink className={itemClass} role='menuitem' to='/notificaciones' onClick={closeDropdown}><span>Notificaciones e instalación</span><FiBell className='text-lg'/></NavLink>
						{sessionLock&&<div className='space-y-2 rounded-lg border border-slate-200 p-2 dark:border-slate-700'>
						 <button type='button' role='menuitem' className='flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg px-2 text-left text-sm font-semibold hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800' onClick={()=>setConfirmLock(true)}><span>Bloquear sesión</span><RiLockPasswordFill className='text-lg'/></button>
						 {confirmLock&&<div className='space-y-2 px-2 text-xs text-slate-600 dark:text-slate-300'><p>Se cerrará la sesión. Los cambios sin guardar pueden perderse.</p><div className='flex flex-wrap gap-2'><button type='button' onClick={()=>{closeDropdown();sessionLock.lock();}} className='min-h-[44px] rounded-lg bg-purple-600 px-3 text-white font-semibold'>Confirmar bloqueo</button><button type='button' onClick={()=>setConfirmLock(false)} className='min-h-[44px] px-2'>Cancelar</button></div></div>}
						 <label className='flex min-h-[44px] items-center gap-2 px-2 text-xs text-slate-600 dark:text-slate-300'><input type='checkbox' checked={sessionLock.enabled} onChange={e=>sessionLock.setAutoLock(e.target.checked)}/>Bloquear tras 15 min de inactividad</label>
						 <p className='px-2 pb-1 text-xs text-slate-500 dark:text-slate-400'>Opcional en este navegador. Requiere volver a ingresar.</p>
						</div>}
						{canResetPassword && (
							<NavLink
								className={itemClass}
								role='menuitem'
								to='/recupero'
								onClick={closeDropdown}
							>
								<span>Cambiar contraseña</span>
								<RiLockPasswordFill className='text-lg' />
							</NavLink>
						)}

						<button
							type='button'
							className='flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30'
							role='menuitem'
							onClick={() => {
								closeDropdown();
								handleLogout();
							}}
						>
							<span>Salir</span>
							<MdOutlineExitToApp className='text-lg' />
						</button>
					</div>
				</motion.div>
			)}
			</AnimatePresence>
		</div>
	);
};

export default AvatarDropdown;
