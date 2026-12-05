import Tippy from '@tippyjs/react';
import React from 'react';
import 'tippy.js/dist/tippy.css';
import 'tippy.js/animations/scale.css';
import 'tippy.js/themes/translucent.css';

const InfoTooltip = ({
	content,
	isInteractive = true,
	placement = 'right',
	hasInteractiveBorder = 20,
	time = 50,
	arrow = true,
	label = 'Más información',
	compact = false,
}) => {

	return (
		<>
			<Tippy
				content={content}
				placement={placement}
				animation={'scale'}
				arrow={arrow}
				interactive={isInteractive}
				interactiveBorder={hasInteractiveBorder}
				maxWidth={240}
				trigger='mouseenter focus click'
				delay={[time, 0]}
				theme={'translucent'}
			>
				<button type='button' aria-label={label} className={'inline-flex shrink-0 items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 '+(compact?'h-11 w-11':'')} onClick={(e) => e.stopPropagation()} onKeyDown={e=>{if(e.key==='Escape')e.currentTarget.blur();}}>
					<svg
						xmlns='http://www.w3.org/2000/svg'
						width='18'
						height='18'
						viewBox='0 0 22 22'
						strokeWidth='1.5'
						stroke='currentColor'
						fill='none'
						strokeLinecap='round'
						strokeLinejoin='round'
					>
						<path stroke='none' d='M0 0h24v24H0z' />
						<circle cx='12' cy='12' r='9' />
						<line x1='12' y1='8' x2='12.01' y2='8' />
						<polyline points='11 12 12 12 12 16 13 16' />
					</svg>
				</button>
			</Tippy>
		</>
	);
};

export default InfoTooltip;
