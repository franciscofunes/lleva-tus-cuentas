import React from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter as Router, Route } from 'react-router-dom';
import AnimatedRoutes from './components/AnimatedRoutes';
import FinancialPageLayout from './components/FinancialPageLayout';
import { applyMiddleware, createStore } from 'redux';
import thunk from 'redux-thunk';
import App from './App';
import AuthSessionBootstrap from './components/AuthSessionBootstrap';
import SessionLockProvider from './components/SessionLockProvider';
import ProtectedRoute from './components/ProtectedRoute';
import './index.css';
import Dashboard from './pages/Dashboard';
import ForgotPassword from './pages/ForgotPassword';
import HomeEntry from './components/HomeEntry';
import LogIn from './pages/LogIn';
import SignUp from './pages/SignUp';
import rootReducer from './reducers/rootReducer';
import SubscriptionCard from './pages/Subscription';
import PaymentSuccess from './pages/PaymentSuccess';
import PaymentFailed from './pages/PaymentFailed';
import Portfolio from './pages/Portfolio';
import PortfolioDetail from './pages/PortfolioDetail';
import PortfolioOAuthConsent from './pages/PortfolioOAuthConsent';
import Banks from './pages/Banks';
import PersonalPlanner from './pages/PersonalPlanner';
import PushSettings from './pages/PushSettings';
import UserPreferences from './pages/UserPreferences';
import {initializeTheme} from './shared/hooks/useDarkMode';
import PushForegroundBridge from './components/PushForegroundBridge';

initializeTheme();

const store = createStore(rootReducer, applyMiddleware(thunk));

const container = document.getElementById('root');
const root = createRoot(container);

root.render(
	<React.StrictMode>
		<Router>
			<Provider store={store}>
				<AuthSessionBootstrap>
					<SessionLockProvider>
					<App />
					<PushForegroundBridge />
					<AnimatedRoutes>
						<Route exact path='/' element={<HomeEntry />} />
						<Route path='/registrarse' element={<SignUp />} />
						<Route path='/ingresar' element={<LogIn />} />
						<Route path='/recupero' element={<ForgotPassword />} />
						<Route path='/integraciones/autorizar' element={<ProtectedRoute><PortfolioOAuthConsent /></ProtectedRoute>} />
						<Route element={<ProtectedRoute><FinancialPageLayout /></ProtectedRoute>}>
							<Route path='/transacciones' element={<Dashboard />} />
							<Route path='/portfolio' element={<Portfolio />} />
							<Route path='/portfolio/:positionId' element={<PortfolioDetail />} />
							<Route path='/bancos' element={<Banks />} />
							<Route path='/organizacion' element={<PersonalPlanner />} />
							<Route path='/notificaciones' element={<PushSettings />} />
							<Route path='/preferencias' element={<UserPreferences />} />
						</Route>
						<Route
							path='/subscripcion'
							element={
								<ProtectedRoute>
									<SubscriptionCard />
								</ProtectedRoute>
							}
						/>
						<Route
							path='/pago-exitoso'
							element={
								<ProtectedRoute>
									<PaymentSuccess />
								</ProtectedRoute>
							}
						/>
						<Route
							path='/pago-fallido'
							element={
								<ProtectedRoute>
									<PaymentFailed />
								</ProtectedRoute>
							}
						/>
					</AnimatedRoutes>
					</SessionLockProvider>
				</AuthSessionBootstrap>
			</Provider>
		</Router>
	</React.StrictMode>
);
