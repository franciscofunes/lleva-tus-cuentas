import { parsePortfolioMarkdown } from './portfolioMarkdown';

describe('parsePortfolioMarkdown monthly FCI returns', () => {
	it('parses a Balanz-style monthly return section and preserves the published total', () => {
		const markdown = `
Institución: Balanz
Producto: ESTRA1A - Dólar Corto Plazo
Categoría: FCI
Moneda: USD
Inversión mínima: US$ 100

Rentabilidad mensual 2026:
- Ene: 0,62%
- Feb: 0,29%
- Mar: 0,95%
- Abr: 0,34%
- May: 0,18%
- Jun: 0,53%
- Jul: 0,33%
- Ago: 0,28%
- Sep: 0,14%
- Oct: 0,04%

Total YTD publicado: 3,75%
`;

		const { parsed, unknown } = parsePortfolioMarkdown(markdown);

		expect(parsed.institution).toBe('Balanz');
		expect(parsed.name).toBe('ESTRA1A - Dólar Corto Plazo');
		expect(parsed.category).toBe('FCI');
		expect(parsed.currency).toBe('USD');
		expect(parsed.minimumInvestment).toBe('100');
		expect(parsed.monthlyReturns).toEqual({
			jan: '0.62',
			feb: '0.29',
			mar: '0.95',
			apr: '0.34',
			may: '0.18',
			jun: '0.53',
			jul: '0.33',
			aug: '0.28',
			sep: '0.14',
			oct: '0.04',
		});
		expect(parsed.publishedYtdReturn).toBe('3.75');
		expect(unknown).toEqual([]);
	});

	it('parses direct monthlyReturns month keys', () => {
		const { parsed } = parsePortfolioMarkdown(`
monthlyReturns.jan: 0.62%
monthlyReturns.feb: 0.29%
publishedYtdReturn: 3.75%
`);

		expect(parsed.monthlyReturns).toEqual({
			jan: '0.62',
			feb: '0.29',
		});
		expect(parsed.publishedYtdReturn).toBe('3.75');
	});
	it('parses the screenshot-style Balanz markdown table with annualized monthly heading', () => {
		const markdown = `
### Rentabilidad mensual anualizada

| Mes | Rentabilidad | Mes | Rentabilidad |
| --- | ---: | --- | ---: |
| Ene | 0,62% | Jul | 0,33% |
| Feb | 0,29% | Ago | 0,28% |
| Mar | 0,95% | Sep | 0,14% |
| Abr | 0,34% | Oct | 0,04% |
| May | 0,18% |   |   |
| Jun | 0,53% |   |   |
| Total | 3,75% |
`;

		const { parsed } = parsePortfolioMarkdown(markdown);

		expect(parsed.monthlyReturns).toEqual({
			jan: '0.62',
			feb: '0.29',
			mar: '0.95',
			apr: '0.34',
			may: '0.18',
			jun: '0.53',
			jul: '0.33',
			aug: '0.28',
			sep: '0.14',
			oct: '0.04',
		});
		expect(parsed.publishedYtdReturn).toBe('3.75');
	});

	it('parses compact OCR/LLM text without markdown colons', () => {
		const markdown = `
Inversión mínima u$s 100
Rentabilidad mensual anualizada
Ene 0,62% Jul 0,33%
Feb 0,29% Ago 0,28%
Mar 0,95% Sep 0,14%
Abr 0,34% Oct 0,04%
May 0,18%
Jun 0,53%
Total 3,75%
`;

		const { parsed } = parsePortfolioMarkdown(markdown);

		expect(parsed.minimumInvestment).toBe('100');
		expect(parsed.monthlyReturns.jan).toBe('0.62');
		expect(parsed.monthlyReturns.oct).toBe('0.04');
		expect(parsed.publishedYtdReturn).toBe('3.75');
	});

});


describe('year-qualified fund history', () => {
	it('preserves distinct years and existing current-period fields', () => {
		const { parsed, unknown } = parsePortfolioMarkdown(`
monthlyReturns.jan: 0.62
monthlyReturnsByYear.2024.jan: 2.25
monthlyReturnsByYear.2025.jan: 0.41
monthlyReturnsByYear.2024.apr: -1.34
annualReturns.2024: 5.50
annualReturns.2025: 5.47
fundComposition.corporateUsd: 60.6
fundAssets: 123456789
fundStatsDate: 2026-11-30
rateType: Historical
`);
		expect(unknown).toEqual([]);
		expect(parsed.monthlyReturns).toEqual({jan:'0.62'});
		expect(parsed.monthlyReturnsByYear).toEqual({'2024':{jan:'2.25',apr:'-1.34'},'2025':{jan:'0.41'}});
		expect(parsed.annualReturns).toEqual({'2024':'5.50','2025':'5.47'});
		expect(parsed.fundComposition).toEqual({corporateUsd:'60.6'});
		expect(parsed.fundAssets).toBe('123456789');
		expect(parsed.fundStatsDate).toBe('2026-11-30');
		expect(parsed.rateType).toBe('HISTORICAL');
	});
	it('does not turn missing or invalid amounts into zero', () => {
		const {parsed} = parsePortfolioMarkdown('annualReturns.2024: N/D\nfundComposition.liquidity: 101\nmonthlyReturnsByYear.2025.feb: 0');
		expect(parsed.annualReturns).toBeUndefined();
		expect(parsed.fundComposition).toBeUndefined();
		expect(parsed.monthlyReturnsByYear['2025']).toEqual({feb:'0'});
	});
});
