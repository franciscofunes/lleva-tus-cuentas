import { motion } from 'framer-motion';
import { AUTHENTICATED_HOME } from './moduleDestinations';
import ModuleNavigation from './ModuleNavigation';
import { FiUserPlus } from 'react-icons/fi';
import { ImEnter } from 'react-icons/im';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useLocation } from 'react-router-dom';
import { logOutAction } from '../actionCreators/authActions';
import AvatarDropdown from './AvatarDropdown';
import DarkModeToggle from './DarkModeToggle';
import NotificationsDropdown from './NotificationsDropdown';

function Navbar() {
	const user = useSelector((state) => state.auth.user);
	const isFetching = useSelector((state) => state.auth.isFetching);
	const location = useLocation();
	const dispatch = useDispatch();

	const handleLogout = () => {
		dispatch(logOutAction());
	};

	const isLogin = location.pathname === '/ingresar';
	const isSignUp = location.pathname === '/registrarse';
	const isRecovery = location.pathname === '/recupero';

	const guestActions = () => {
		if (isFetching) {
			return (
				<div
					className='flex items-center gap-2'
					aria-label='Verificando sesión'
				>
					<div className='hidden sm:block h-10 w-24 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-700' />
					<div className='h-10 w-10 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-700' />
				</div>
			);
		}

		if (user) return null;

		return (
			<div className='flex items-center gap-2'>
				{!isLogin && (
					<Link
						to='/ingresar'
						className='inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-300 px-3 text-sm font-bold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800'
					>
						<ImEnter className='text-base' />
						<span className={isSignUp ? 'inline' : 'hidden sm:inline'}>Ingresar</span>
					</Link>
				)}

				{!isSignUp && !isRecovery && (
					<Link
						to='/registrarse'
						className='inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-purple-600 px-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-purple-700'
					>
						<FiUserPlus className='text-base' />
						<span className='hidden sm:inline'>Registrarme</span>
					</Link>
				)}
			</div>
		);
	};

	return (
		<>
		<motion.header
			animate={{ opacity: 1 }}
			initial={{ opacity: 0 }}
			transition={{ delay: 0.05, duration: 0.3 }}
			className='ltc-app-header sticky top-0 z-[70] border-b border-slate-200/90 bg-white/95 shadow-sm backdrop-blur dark:border-slate-700 dark:bg-slate-900/95'
		>
			<div className='mx-auto flex min-h-[72px] w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8'>
				<Link
					to={user ? AUTHENTICATED_HOME : '/'}
					className='shrink-0 font-Montserrat text-3xl font-extrabold tracking-wider text-slate-900 dark:text-white'
					aria-label={user ? 'Ir a Mi organización' : 'Ir al inicio'}
				>
					LTC<span className='text-green-600'>$</span>
				</Link>

				{user && !isFetching && <ModuleNavigation />}

				<div className='flex min-w-0 items-center gap-1.5 sm:gap-2'>
					{user && !isFetching ? (
						<>
							<NotificationsDropdown />
							<DarkModeToggle />
							<AvatarDropdown user={user} handleLogout={handleLogout} />
						</>
					) : (
						<>
							{guestActions()}
							<DarkModeToggle />
						</>
					)}
				</div>
			</div>

		</motion.header>
		{user && !isFetching && <ModuleNavigation mobile />}
		</>
	);
}

export default Navbar;
