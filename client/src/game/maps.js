// Dữ liệu bản đồ phía client (đồng bộ server/src/maps). 7 bản đồ gốc + 20 danh lam thắng cảnh Việt Nam & Thế giới.
import pho_cong_nghe from '../../assets/maps/pho_cong_nghe.json';
import angkor from '../../assets/maps/angkor.json';
import bridge from '../../assets/maps/bridge.json';
import cargoship from '../../assets/maps/cargoship.json';
import dalat from '../../assets/maps/dalat.json';
import danang from '../../assets/maps/danang.json';
import factory from '../../assets/maps/factory.json';
import fuji from '../../assets/maps/fuji.json';
import giza from '../../assets/maps/giza.json';
import greatwall from '../../assets/maps/greatwall.json';
import halong from '../../assets/maps/halong.json';
import hoguom from '../../assets/maps/hoguom.json';
import hoian from '../../assets/maps/hoian.json';
import hue from '../../assets/maps/hue.json';
import iceland from '../../assets/maps/iceland.json';
import london from '../../assets/maps/london.json';
import machupicchu from '../../assets/maps/machupicchu.json';
import mansion from '../../assets/maps/mansion.json';
import mocchau from '../../assets/maps/mocchau.json';
import newyork from '../../assets/maps/newyork.json';
import nhatrang from '../../assets/maps/nhatrang.json';
import paris from '../../assets/maps/paris.json';
import petra from '../../assets/maps/petra.json';
import phuquoc from '../../assets/maps/phuquoc.json';
import rio from '../../assets/maps/rio.json';
import rome from '../../assets/maps/rome.json';
import saigon from '../../assets/maps/saigon.json';
import santorini from '../../assets/maps/santorini.json';
import sapa from '../../assets/maps/sapa.json';
import seoul from '../../assets/maps/seoul.json';
import subway from '../../assets/maps/subway.json';
import warehouse from '../../assets/maps/warehouse.json';

export const DEFAULT_MAP_ID = 'pho_cong_nghe';
export const MAPS = {
  pho_cong_nghe,
  angkor, bridge, cargoship, dalat, danang, factory, fuji, giza, greatwall, halong,
  hoguom, hoian, hue, iceland, london, machupicchu, mansion, mocchau, newyork, nhatrang,
  paris, petra, phuquoc, rio, rome, saigon, santorini, sapa, seoul, subway, warehouse,
};

export function getMapData(id) {
  return MAPS[id] || MAPS[DEFAULT_MAP_ID];
}
