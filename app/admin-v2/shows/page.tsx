import {requireV2Page} from '../../../lib/auth/v2-admin';
import ShowsWorkspace from '../../../components/admin/ShowsWorkspace';
export default async function Page(){const actor=await requireV2Page('shows.manage');return <ShowsWorkspace canSchedule={actor.permissions.includes('schedule.manage')}/>;}
