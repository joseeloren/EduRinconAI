import { CurriculumPage } from '@/components/curriculum/curriculum-page';
export default async function Page({params}:{params:Promise<{locale:string}>}){return <CurriculumPage locale={(await params).locale} adminOnly/>;}
