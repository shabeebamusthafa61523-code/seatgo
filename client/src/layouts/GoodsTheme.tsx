import { Outlet } from 'react-router-dom'

/** Gives the goods pages their colour. */
export function GoodsTheme() {
  return (
    <div data-service="goods">
      <Outlet />
    </div>
  )
}
