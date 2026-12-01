import {LibraryPage} from '@/components/pedagogy/library-page';export default async function Page({params}:{params:Promise<{locale:string}>}){return <LibraryPage locale={(await params).locale}/>;}
