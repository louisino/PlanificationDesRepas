import Planner from './planner'
import { loadMeals } from './meal-actions'

export default async function HomePage() {
  const {data, error} = await loadMeals()
  return <Planner data={data} loadError={error} timestamp={Date.now()} />
}
