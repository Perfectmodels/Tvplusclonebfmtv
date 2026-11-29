import {requireV2Page} from '../../../lib/auth/v2-admin';
import ScheduleWorkspace from '../../../components/admin/ScheduleWorkspace';
export default async function Page(){await requireV2Page('schedule.manage');return <ScheduleWorkspace/>;}
