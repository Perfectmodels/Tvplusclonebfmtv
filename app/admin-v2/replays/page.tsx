import {requireV2Page} from '../../../lib/auth/v2-admin';
import ReplayWorkspace from '../../../components/admin/ReplayWorkspace';
export default async function Page(){await requireV2Page('shows.manage');return <ReplayWorkspace/>;}
