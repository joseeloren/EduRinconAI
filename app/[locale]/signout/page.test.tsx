// @vitest-environment jsdom
import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
const mocks=vi.hoisted(()=>({signOut:vi.fn(),replace:vi.fn(),refresh:vi.fn()}));
vi.mock('next-auth/react',()=>({signOut:mocks.signOut}));
vi.mock('next-intl',()=>({useTranslations:()=>((key:string)=>key)}));
vi.mock('@/i18n/navigation',()=>({useRouter:()=>({replace:mocks.replace,refresh:mocks.refresh}),Link:({children,...props}:any)=><a {...props}>{children}</a>}));
vi.mock('next/image',()=>({default:({priority,...props}:any)=><img {...props}/>}));
vi.mock('@/components/ui/language-switcher',()=>({LanguageSwitcher:()=>null}));
import SignOutPage from './page';
afterEach(()=>{cleanup();vi.resetAllMocks();});
it('sale al login relativo del dominio actual aunque Auth.js devuelva localhost',async()=>{
 mocks.signOut.mockResolvedValue({url:'https://localhost:3301/es/login'});
 render(<SignOutPage/>);fireEvent.click(screen.getByRole('button',{name:'confirm'}));
 await waitFor(()=>expect(mocks.replace).toHaveBeenCalledWith('/login'));
 expect(mocks.signOut).toHaveBeenCalledWith({redirect:false});expect(mocks.refresh).toHaveBeenCalledOnce();
});
it('un fallo al cerrar sesión mantiene la página y permite reintentar',async()=>{
 mocks.signOut.mockRejectedValue(new Error('Synthetic network failure'));
 render(<SignOutPage/>);fireEvent.click(screen.getByRole('button',{name:'confirm'}));
 await waitFor(()=>expect(screen.getByRole('alert').textContent).toBe('error'));
 expect(mocks.replace).not.toHaveBeenCalled();expect(mocks.refresh).not.toHaveBeenCalled();expect(screen.getByRole('button',{name:'confirm'}).hasAttribute('disabled')).toBe(false);
});
