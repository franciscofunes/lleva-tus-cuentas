import {reconcileOnce} from './reminderReconciliation';
beforeEach(()=>localStorage.clear());
test('deduplicates simultaneous calls and caps successful maintenance at once per day',async()=>{
 let complete;const work=jest.fn(()=>new Promise(resolve=>{complete=resolve;}));const now=Date.now();
 const first=reconcileOnce('a',work,now);expect(await reconcileOnce('a',work,now)).toBe(false);
 complete();expect(await first).toBe(true);expect(await reconcileOnce('a',work,now+1000)).toBe(false);expect(work).toHaveBeenCalledTimes(1);
});
test('failed quota call has cooldown without retrying on navigation',async()=>{
 const now=Date.now(),work=jest.fn().mockRejectedValueOnce(new Error('429')).mockResolvedValue(undefined);
 await expect(reconcileOnce('b',work,now)).rejects.toThrow('429');expect(await reconcileOnce('b',work,now+1000)).toBe(false);
 expect(await reconcileOnce('b',work,now+16*60000)).toBe(true);expect(work).toHaveBeenCalledTimes(2);
});
