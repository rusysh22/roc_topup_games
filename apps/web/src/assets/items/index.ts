import gem_pass from "./gem/pass.webp";
import gem_few from "./gem/few.webp";
import gem_pile from "./gem/pile.webp";
import gem_pouch from "./gem/pouch.webp";
import gem_briefcase from "./gem/briefcase.webp";
import gem_safe from "./gem/safe.webp";
import gem_barrel from "./gem/barrel.webp";
import gem_truck from "./gem/truck.webp";
import gem_vault from "./gem/vault.webp";
import vp_pass from "./vp/pass.webp";
import vp_few from "./vp/few.webp";
import vp_pile from "./vp/pile.webp";
import vp_pouch from "./vp/pouch.webp";
import vp_briefcase from "./vp/briefcase.webp";
import vp_safe from "./vp/safe.webp";
import vp_barrel from "./vp/barrel.webp";
import vp_truck from "./vp/truck.webp";
import vp_vault from "./vp/vault.webp";
import uc_pass from "./uc/pass.webp";
import uc_few from "./uc/few.webp";
import uc_pile from "./uc/pile.webp";
import uc_pouch from "./uc/pouch.webp";
import uc_briefcase from "./uc/briefcase.webp";
import uc_safe from "./uc/safe.webp";
import uc_barrel from "./uc/barrel.webp";
import uc_truck from "./uc/truck.webp";
import uc_vault from "./uc/vault.webp";
import cp_pass from "./cp/pass.webp";
import cp_few from "./cp/few.webp";
import cp_pile from "./cp/pile.webp";
import cp_pouch from "./cp/pouch.webp";
import cp_briefcase from "./cp/briefcase.webp";
import cp_safe from "./cp/safe.webp";
import cp_barrel from "./cp/barrel.webp";
import cp_truck from "./cp/truck.webp";
import cp_vault from "./cp/vault.webp";
import delta_pass from "./delta/pass.webp";
import delta_few from "./delta/few.webp";
import delta_pile from "./delta/pile.webp";
import delta_pouch from "./delta/pouch.webp";
import delta_briefcase from "./delta/briefcase.webp";
import delta_safe from "./delta/safe.webp";
import delta_barrel from "./delta/barrel.webp";
import delta_truck from "./delta/truck.webp";
import delta_vault from "./delta/vault.webp";
import genesis_pass from "./genesis/pass.webp";
import genesis_few from "./genesis/few.webp";
import genesis_pile from "./genesis/pile.webp";
import genesis_pouch from "./genesis/pouch.webp";
import genesis_briefcase from "./genesis/briefcase.webp";
import genesis_safe from "./genesis/safe.webp";
import genesis_barrel from "./genesis/barrel.webp";
import genesis_truck from "./genesis/truck.webp";
import genesis_vault from "./genesis/vault.webp";
import oneiric_pass from "./oneiric/pass.webp";
import oneiric_few from "./oneiric/few.webp";
import oneiric_pile from "./oneiric/pile.webp";
import oneiric_pouch from "./oneiric/pouch.webp";
import oneiric_briefcase from "./oneiric/briefcase.webp";
import oneiric_safe from "./oneiric/safe.webp";
import oneiric_barrel from "./oneiric/barrel.webp";
import oneiric_truck from "./oneiric/truck.webp";
import oneiric_vault from "./oneiric/vault.webp";
import token_pass from "./token/pass.webp";
import token_few from "./token/few.webp";
import token_pile from "./token/pile.webp";
import token_pouch from "./token/pouch.webp";
import token_briefcase from "./token/briefcase.webp";
import token_safe from "./token/safe.webp";
import token_barrel from "./token/barrel.webp";
import token_truck from "./token/truck.webp";
import token_vault from "./token/vault.webp";
import crystal_pass from "./crystal/pass.webp";
import crystal_few from "./crystal/few.webp";
import crystal_pile from "./crystal/pile.webp";
import crystal_pouch from "./crystal/pouch.webp";
import crystal_briefcase from "./crystal/briefcase.webp";
import crystal_safe from "./crystal/safe.webp";
import crystal_barrel from "./crystal/barrel.webp";
import crystal_truck from "./crystal/truck.webp";
import crystal_vault from "./crystal/vault.webp";
import robux_pass from "./robux/pass.webp";
import robux_few from "./robux/few.webp";
import robux_pile from "./robux/pile.webp";
import robux_pouch from "./robux/pouch.webp";
import robux_briefcase from "./robux/briefcase.webp";
import robux_safe from "./robux/safe.webp";
import robux_barrel from "./robux/barrel.webp";
import robux_truck from "./robux/truck.webp";
import robux_vault from "./robux/vault.webp";
import coin_pass from "./coin/pass.webp";
import coin_few from "./coin/few.webp";
import coin_pile from "./coin/pile.webp";
import coin_pouch from "./coin/pouch.webp";
import coin_briefcase from "./coin/briefcase.webp";
import coin_safe from "./coin/safe.webp";
import coin_barrel from "./coin/barrel.webp";
import coin_truck from "./coin/truck.webp";
import coin_vault from "./coin/vault.webp";
import cash_pass from "./cash/pass.webp";
import cash_few from "./cash/few.webp";
import cash_pile from "./cash/pile.webp";
import cash_pouch from "./cash/pouch.webp";
import cash_briefcase from "./cash/briefcase.webp";
import cash_safe from "./cash/safe.webp";
import cash_barrel from "./cash/barrel.webp";
import cash_truck from "./cash/truck.webp";
import cash_vault from "./cash/vault.webp";
import pulsa_pass from "./pulsa/pass.webp";
import pulsa_few from "./pulsa/few.webp";
import pulsa_pile from "./pulsa/pile.webp";
import pulsa_pouch from "./pulsa/pouch.webp";
import pulsa_briefcase from "./pulsa/briefcase.webp";
import pulsa_safe from "./pulsa/safe.webp";
import pulsa_barrel from "./pulsa/barrel.webp";
import pulsa_truck from "./pulsa/truck.webp";
import pulsa_vault from "./pulsa/vault.webp";
import voucher_pass from "./voucher/pass.webp";
import voucher_few from "./voucher/few.webp";
import voucher_pile from "./voucher/pile.webp";
import voucher_pouch from "./voucher/pouch.webp";
import voucher_briefcase from "./voucher/briefcase.webp";
import voucher_safe from "./voucher/safe.webp";
import voucher_barrel from "./voucher/barrel.webp";
import voucher_truck from "./voucher/truck.webp";
import voucher_vault from "./voucher/vault.webp";
import type { ItemArt } from "@/lib/item-art";
import type { ItemTheme } from "@/lib/item-theme";

/** Render 3D buatan sendiri, latar transparan (D-061, D-064). Sumber: design/item-art. */
export const ITEM_ART: Record<ItemTheme, Record<ItemArt, { src: string }>> = {
  gem: {
    pass: gem_pass,
    few: gem_few,
    pile: gem_pile,
    pouch: gem_pouch,
    briefcase: gem_briefcase,
    safe: gem_safe,
    barrel: gem_barrel,
    truck: gem_truck,
    vault: gem_vault,
  },
  vp: {
    pass: vp_pass,
    few: vp_few,
    pile: vp_pile,
    pouch: vp_pouch,
    briefcase: vp_briefcase,
    safe: vp_safe,
    barrel: vp_barrel,
    truck: vp_truck,
    vault: vp_vault,
  },
  uc: {
    pass: uc_pass,
    few: uc_few,
    pile: uc_pile,
    pouch: uc_pouch,
    briefcase: uc_briefcase,
    safe: uc_safe,
    barrel: uc_barrel,
    truck: uc_truck,
    vault: uc_vault,
  },
  cp: {
    pass: cp_pass,
    few: cp_few,
    pile: cp_pile,
    pouch: cp_pouch,
    briefcase: cp_briefcase,
    safe: cp_safe,
    barrel: cp_barrel,
    truck: cp_truck,
    vault: cp_vault,
  },
  delta: {
    pass: delta_pass,
    few: delta_few,
    pile: delta_pile,
    pouch: delta_pouch,
    briefcase: delta_briefcase,
    safe: delta_safe,
    barrel: delta_barrel,
    truck: delta_truck,
    vault: delta_vault,
  },
  genesis: {
    pass: genesis_pass,
    few: genesis_few,
    pile: genesis_pile,
    pouch: genesis_pouch,
    briefcase: genesis_briefcase,
    safe: genesis_safe,
    barrel: genesis_barrel,
    truck: genesis_truck,
    vault: genesis_vault,
  },
  oneiric: {
    pass: oneiric_pass,
    few: oneiric_few,
    pile: oneiric_pile,
    pouch: oneiric_pouch,
    briefcase: oneiric_briefcase,
    safe: oneiric_safe,
    barrel: oneiric_barrel,
    truck: oneiric_truck,
    vault: oneiric_vault,
  },
  token: {
    pass: token_pass,
    few: token_few,
    pile: token_pile,
    pouch: token_pouch,
    briefcase: token_briefcase,
    safe: token_safe,
    barrel: token_barrel,
    truck: token_truck,
    vault: token_vault,
  },
  crystal: {
    pass: crystal_pass,
    few: crystal_few,
    pile: crystal_pile,
    pouch: crystal_pouch,
    briefcase: crystal_briefcase,
    safe: crystal_safe,
    barrel: crystal_barrel,
    truck: crystal_truck,
    vault: crystal_vault,
  },
  robux: {
    pass: robux_pass,
    few: robux_few,
    pile: robux_pile,
    pouch: robux_pouch,
    briefcase: robux_briefcase,
    safe: robux_safe,
    barrel: robux_barrel,
    truck: robux_truck,
    vault: robux_vault,
  },
  coin: {
    pass: coin_pass,
    few: coin_few,
    pile: coin_pile,
    pouch: coin_pouch,
    briefcase: coin_briefcase,
    safe: coin_safe,
    barrel: coin_barrel,
    truck: coin_truck,
    vault: coin_vault,
  },
  cash: {
    pass: cash_pass,
    few: cash_few,
    pile: cash_pile,
    pouch: cash_pouch,
    briefcase: cash_briefcase,
    safe: cash_safe,
    barrel: cash_barrel,
    truck: cash_truck,
    vault: cash_vault,
  },
  pulsa: {
    pass: pulsa_pass,
    few: pulsa_few,
    pile: pulsa_pile,
    pouch: pulsa_pouch,
    briefcase: pulsa_briefcase,
    safe: pulsa_safe,
    barrel: pulsa_barrel,
    truck: pulsa_truck,
    vault: pulsa_vault,
  },
  voucher: {
    pass: voucher_pass,
    few: voucher_few,
    pile: voucher_pile,
    pouch: voucher_pouch,
    briefcase: voucher_briefcase,
    safe: voucher_safe,
    barrel: voucher_barrel,
    truck: voucher_truck,
    vault: voucher_vault,
  },
};
