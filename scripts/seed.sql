-- Viaje de demo: 5 personas, disponibilidades, ciudades, lugares, votos, comentarios, deseos y calendario.
-- Es idempotente: borra y vuelve a crear el viaje de demo (los demás viajes no se tocan).
-- Pensado para una base de prueba (local o un branch de Neon), no para producción.
-- Para entrar: inicia sesión y abre /unirse/DEMO27.
-- Los pins de demo usan coordenadas propias (sin place_id), así que no caducan.

DELETE FROM trips WHERE id = '00000000-0000-4000-8000-000000000001';

INSERT INTO users (id, name, email, image_url) VALUES
  ('demo-cata',  'Catalina Rojas',  NULL, NULL),
  ('demo-benja', 'Benjamín Soto',   NULL, NULL),
  ('demo-javi',  'Javiera Muñoz',   NULL, NULL),
  ('demo-tomi',  'Tomás Fuentes',   NULL, NULL),
  ('demo-sofi',  'Sofía Pérez',     NULL, NULL)
ON CONFLICT (id) DO UPDATE SET name = excluded.name;

INSERT INTO trips (id, name, description, year, base_currency, invite_code, invite_enabled, start_date, end_date, created_by) VALUES
  ('00000000-0000-4000-8000-000000000001', 'Europa 2027 (demo)', 'Viaje de ejemplo con datos ficticios para probar la app.', 2027, 'EUR', 'DEMO27', true, '2027-06-15', '2027-08-10', 'demo-cata');

INSERT INTO trip_members (trip_id, user_id, role, color, avatar_emoji, arrive_from_label, return_to_label, availability_done_at, joined_at) VALUES
  ('00000000-0000-4000-8000-000000000001', 'demo-cata',  'organizer', '#1D4ED8', NULL, 'Santiago', 'Santiago', now() - interval '6 days',  now() - interval '9 days'),
  ('00000000-0000-4000-8000-000000000001', 'demo-benja', 'member',    '#BE123C', NULL, 'Santiago', 'Santiago', now() - interval '5 days',  now() - interval '8 days'),
  ('00000000-0000-4000-8000-000000000001', 'demo-javi',  'member',    '#15803D', '🎒', 'Madrid',   'Santiago', now() - interval '4 days',  now() - interval '8 days'),
  ('00000000-0000-4000-8000-000000000001', 'demo-tomi',  'member',    '#B45309', NULL, 'Santiago', 'Lisboa',   now() - interval '3 days',  now() - interval '7 days'),
  ('00000000-0000-4000-8000-000000000001', 'demo-sofi',  'member',    '#6D28D9', NULL, 'Londres',  'Londres',  NULL,                       now() - interval '2 days');

INSERT INTO availability (trip_id, user_id, start_date, end_date, status, note) VALUES
  ('00000000-0000-4000-8000-000000000001', 'demo-cata',  '2027-06-20', '2027-07-25', 'available', NULL),
  ('00000000-0000-4000-8000-000000000001', 'demo-cata',  '2027-07-26', '2027-08-05', 'maybe',     'Depende de mi práctica'),
  ('00000000-0000-4000-8000-000000000001', 'demo-benja', '2027-07-01', '2027-07-20', 'available', NULL),
  ('00000000-0000-4000-8000-000000000001', 'demo-benja', '2027-12-18', '2027-12-30', 'available', 'Navidad en Europa?'),
  ('00000000-0000-4000-8000-000000000001', 'demo-javi',  '2027-06-15', '2027-07-10', 'available', 'Termina mi intercambio'),
  ('00000000-0000-4000-8000-000000000001', 'demo-javi',  '2027-07-11', '2027-07-15', 'maybe',     NULL),
  ('00000000-0000-4000-8000-000000000001', 'demo-tomi',  '2027-07-05', '2027-07-31', 'available', NULL);

-- Ciudades
INSERT INTO places (id, trip_id, kind, category, title, lat, lng, country_code, created_by, created_at) VALUES
  ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000001', 'city', NULL, 'Lisboa',    38.7223,  -9.1393, 'PT', 'demo-tomi',  now() - interval '7 days'),
  ('00000000-0000-4000-8000-000000000102', '00000000-0000-4000-8000-000000000001', 'city', NULL, 'Madrid',    40.4168,  -3.7038, 'ES', 'demo-javi',  now() - interval '7 days'),
  ('00000000-0000-4000-8000-000000000103', '00000000-0000-4000-8000-000000000001', 'city', NULL, 'Barcelona', 41.3874,   2.1686, 'ES', 'demo-cata',  now() - interval '6 days'),
  ('00000000-0000-4000-8000-000000000104', '00000000-0000-4000-8000-000000000001', 'city', NULL, 'París',     48.8566,   2.3522, 'FR', 'demo-sofi',  now() - interval '6 days'),
  ('00000000-0000-4000-8000-000000000105', '00000000-0000-4000-8000-000000000001', 'city', NULL, 'Ámsterdam', 52.3676,   4.9041, 'NL', 'demo-cata',  now() - interval '5 days'),
  ('00000000-0000-4000-8000-000000000106', '00000000-0000-4000-8000-000000000001', 'city', NULL, 'Praga',     50.0755,  14.4378, 'CZ', 'demo-benja', now() - interval '5 days'),
  ('00000000-0000-4000-8000-000000000107', '00000000-0000-4000-8000-000000000001', 'city', NULL, 'Roma',      41.9028,  12.4964, 'IT', 'demo-sofi',  now() - interval '2 days');

-- Lugares
INSERT INTO places (id, trip_id, kind, category, title, note, url, lat, lng, city_id, country_code, event_start, event_end, created_by, created_at) VALUES
  ('00000000-0000-4000-8000-000000000201', '00000000-0000-4000-8000-000000000001', 'place', 'attraction', 'Torre de Belém', 'Ir temprano para evitar filas', NULL, 38.6916, -9.2160, '00000000-0000-4000-8000-000000000101', 'PT', NULL, NULL, 'demo-tomi', now() - interval '7 days'),
  ('00000000-0000-4000-8000-000000000202', '00000000-0000-4000-8000-000000000001', 'place', 'food', 'Pastéis de Belém', 'Los originales. Pedir canela aparte', NULL, 38.6975, -9.2032, '00000000-0000-4000-8000-000000000101', 'PT', NULL, NULL, 'demo-cata', now() - interval '6 days'),
  ('00000000-0000-4000-8000-000000000203', '00000000-0000-4000-8000-000000000001', 'place', 'attraction', 'Mirador Senhora do Monte', 'El mejor atardecer de Lisboa', NULL, 38.7193, -9.1325, '00000000-0000-4000-8000-000000000101', 'PT', NULL, NULL, 'demo-javi', now() - interval '6 days'),
  ('00000000-0000-4000-8000-000000000204', '00000000-0000-4000-8000-000000000001', 'place', 'event', 'Festival de verano (demo)', 'Evento de ejemplo con fecha: aparece en el calendario', NULL, 38.7075, -9.1364, '00000000-0000-4000-8000-000000000101', 'PT', '2027-07-08', '2027-07-10', 'demo-tomi', now() - interval '3 days'),
  ('00000000-0000-4000-8000-000000000205', '00000000-0000-4000-8000-000000000001', 'place', 'museum', 'Museo del Prado', 'Gratis las últimas 2 horas', 'https://www.museodelprado.es', 40.4138, -3.6921, '00000000-0000-4000-8000-000000000102', 'ES', NULL, NULL, 'demo-javi', now() - interval '5 days'),
  ('00000000-0000-4000-8000-000000000206', '00000000-0000-4000-8000-000000000001', 'place', 'food', 'Mercado de San Miguel', NULL, NULL, 40.4154, -3.7090, '00000000-0000-4000-8000-000000000102', 'ES', NULL, NULL, 'demo-benja', now() - interval '5 days'),
  ('00000000-0000-4000-8000-000000000207', '00000000-0000-4000-8000-000000000001', 'place', 'attraction', 'Sagrada Família', 'Comprar entradas con anticipación', 'https://sagradafamilia.org', 41.4036, 2.1744, '00000000-0000-4000-8000-000000000103', 'ES', NULL, NULL, 'demo-cata', now() - interval '4 days'),
  ('00000000-0000-4000-8000-000000000208', '00000000-0000-4000-8000-000000000001', 'place', 'nature', 'Playa de la Barceloneta', NULL, NULL, 41.3784, 2.1925, '00000000-0000-4000-8000-000000000103', 'ES', NULL, NULL, 'demo-benja', now() - interval '4 days'),
  ('00000000-0000-4000-8000-000000000209', '00000000-0000-4000-8000-000000000001', 'place', 'museum', 'Museo del Louvre', NULL, NULL, 48.8606, 2.3376, '00000000-0000-4000-8000-000000000104', 'FR', NULL, NULL, 'demo-sofi', now() - interval '4 days'),
  ('00000000-0000-4000-8000-000000000210', '00000000-0000-4000-8000-000000000001', 'place', 'attraction', 'Montmartre', 'Subir caminando, no en funicular', NULL, 48.8867, 2.3431, '00000000-0000-4000-8000-000000000104', 'FR', NULL, NULL, 'demo-cata', now() - interval '3 days'),
  ('00000000-0000-4000-8000-000000000211', '00000000-0000-4000-8000-000000000001', 'place', 'museum', 'Rijksmuseum', NULL, NULL, 52.3600, 4.8852, '00000000-0000-4000-8000-000000000105', 'NL', NULL, NULL, 'demo-tomi', now() - interval '3 days'),
  ('00000000-0000-4000-8000-000000000212', '00000000-0000-4000-8000-000000000001', 'place', 'nature', 'Vondelpark', 'Arrendar bicis aquí', NULL, 52.3580, 4.8686, '00000000-0000-4000-8000-000000000105', 'NL', NULL, NULL, 'demo-javi', now() - interval '3 days'),
  ('00000000-0000-4000-8000-000000000213', '00000000-0000-4000-8000-000000000001', 'place', 'attraction', 'Puente de Carlos', NULL, NULL, 50.0865, 14.4114, '00000000-0000-4000-8000-000000000106', 'CZ', NULL, NULL, 'demo-benja', now() - interval '2 days'),
  ('00000000-0000-4000-8000-000000000214', '00000000-0000-4000-8000-000000000001', 'place', 'attraction', 'Coliseo', NULL, NULL, 41.8902, 12.4922, '00000000-0000-4000-8000-000000000107', 'IT', NULL, NULL, 'demo-sofi', now() - interval '2 days'),
  ('00000000-0000-4000-8000-000000000215', '00000000-0000-4000-8000-000000000001', 'place', 'nightlife', 'Trastevere de noche', NULL, NULL, 41.8897, 12.4697, '00000000-0000-4000-8000-000000000107', 'IT', NULL, NULL, 'demo-tomi', now() - interval '1 day');

INSERT INTO votes (trip_id, user_id, value, place_id) VALUES
  ('00000000-0000-4000-8000-000000000001', 'demo-cata',  'must', '00000000-0000-4000-8000-000000000203'),
  ('00000000-0000-4000-8000-000000000001', 'demo-benja', 'must', '00000000-0000-4000-8000-000000000202'),
  ('00000000-0000-4000-8000-000000000001', 'demo-javi',  'like', '00000000-0000-4000-8000-000000000202'),
  ('00000000-0000-4000-8000-000000000001', 'demo-tomi',  'must', '00000000-0000-4000-8000-000000000202'),
  ('00000000-0000-4000-8000-000000000001', 'demo-cata',  'like', '00000000-0000-4000-8000-000000000205'),
  ('00000000-0000-4000-8000-000000000001', 'demo-javi',  'must', '00000000-0000-4000-8000-000000000205'),
  ('00000000-0000-4000-8000-000000000001', 'demo-benja', 'like', '00000000-0000-4000-8000-000000000207'),
  ('00000000-0000-4000-8000-000000000001', 'demo-tomi',  'must', '00000000-0000-4000-8000-000000000207'),
  ('00000000-0000-4000-8000-000000000001', 'demo-sofi',  'like', '00000000-0000-4000-8000-000000000209'),
  ('00000000-0000-4000-8000-000000000001', 'demo-cata',  'like', '00000000-0000-4000-8000-000000000212'),
  ('00000000-0000-4000-8000-000000000001', 'demo-javi',  'like', '00000000-0000-4000-8000-000000000214'),
  ('00000000-0000-4000-8000-000000000001', 'demo-sofi',  'must', '00000000-0000-4000-8000-000000000214');

INSERT INTO comments (trip_id, author_id, body, place_id, created_at) VALUES
  ('00000000-0000-4000-8000-000000000001', 'demo-benja', 'Vamos el primer día, queda cerca de la Torre de Belém', '00000000-0000-4000-8000-000000000202', now() - interval '5 days'),
  ('00000000-0000-4000-8000-000000000001', 'demo-tomi',  'Apoyo, y después caminamos al Monasterio de los Jerónimos', '00000000-0000-4000-8000-000000000202', now() - interval '4 days'),
  ('00000000-0000-4000-8000-000000000001', 'demo-cata',  'Las entradas se agotan, hay que comprarlas apenas tengamos fechas', '00000000-0000-4000-8000-000000000207', now() - interval '3 days'),
  ('00000000-0000-4000-8000-000000000001', 'demo-sofi',  '¿Alguien se anima a entrar de noche? Hay visitas nocturnas', '00000000-0000-4000-8000-000000000214', now() - interval '1 day');

INSERT INTO wishlist_items (id, trip_id, user_id, title, kind, priority, note, place_id, created_at) VALUES
  ('00000000-0000-4000-8000-000000000301', '00000000-0000-4000-8000-000000000001', 'demo-cata',  'Ver el atardecer en un mirador de Lisboa', 'experience', 'must',        NULL, '00000000-0000-4000-8000-000000000203', now() - interval '6 days'),
  ('00000000-0000-4000-8000-000000000302', '00000000-0000-4000-8000-000000000001', 'demo-cata',  'Recorrer Ámsterdam en bici',               'activity',   'would_like',  NULL, '00000000-0000-4000-8000-000000000105', now() - interval '5 days'),
  ('00000000-0000-4000-8000-000000000303', '00000000-0000-4000-8000-000000000001', 'demo-benja', 'Comer pastéis de nata',                    'activity',   'must',        'Muchos', '00000000-0000-4000-8000-000000000202', now() - interval '5 days'),
  ('00000000-0000-4000-8000-000000000304', '00000000-0000-4000-8000-000000000001', 'demo-benja', 'Praga',                                    'city',       'would_like',  NULL, '00000000-0000-4000-8000-000000000106', now() - interval '4 days'),
  ('00000000-0000-4000-8000-000000000305', '00000000-0000-4000-8000-000000000001', 'demo-javi',  'Museo del Prado',                          'place',      'must',        NULL, '00000000-0000-4000-8000-000000000205', now() - interval '4 days'),
  ('00000000-0000-4000-8000-000000000306', '00000000-0000-4000-8000-000000000001', 'demo-javi',  'Ver un partido de fútbol',                 'experience', 'if_possible', 'Real Madrid o Barça', NULL, now() - interval '3 days'),
  ('00000000-0000-4000-8000-000000000307', '00000000-0000-4000-8000-000000000001', 'demo-tomi',  'Salir de fiesta en Barcelona',             'experience', 'would_like',  NULL, '00000000-0000-4000-8000-000000000103', now() - interval '3 days'),
  ('00000000-0000-4000-8000-000000000308', '00000000-0000-4000-8000-000000000001', 'demo-sofi',  'Roma',                                     'city',       'must',        NULL, '00000000-0000-4000-8000-000000000107', now() - interval '2 days'),
  ('00000000-0000-4000-8000-000000000309', '00000000-0000-4000-8000-000000000001', 'demo-sofi',  'Ver un partido de fútbol',                 'experience', 'would_like',  NULL, NULL, now() - interval '1 day');

INSERT INTO wishlist_plus_ones (wish_id, user_id, trip_id) VALUES
  ('00000000-0000-4000-8000-000000000301', 'demo-benja', '00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000301', 'demo-javi',  '00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000303', 'demo-tomi',  '00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000305', 'demo-cata',  '00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000308', 'demo-javi',  '00000000-0000-4000-8000-000000000001');

-- Calendario: destinos (rangos de días) y actividades (un día, hora opcional)
INSERT INTO plan_items (id, trip_id, kind, title, start_date, end_date, start_time, place_id, note, created_by, created_at) VALUES
  ('00000000-0000-4000-8000-000000000401', '00000000-0000-4000-8000-000000000001', 'destination', 'Lisboa',    '2027-07-01', '2027-07-04', NULL,       '00000000-0000-4000-8000-000000000101', NULL, 'demo-tomi',  now() - interval '2 days'),
  ('00000000-0000-4000-8000-000000000402', '00000000-0000-4000-8000-000000000001', 'destination', 'Madrid',    '2027-07-05', '2027-07-07', NULL,       '00000000-0000-4000-8000-000000000102', NULL, 'demo-javi',  now() - interval '2 days'),
  ('00000000-0000-4000-8000-000000000403', '00000000-0000-4000-8000-000000000001', 'destination', 'Barcelona', '2027-07-08', '2027-07-11', NULL,       '00000000-0000-4000-8000-000000000103', 'Javi se devuelve el 10', 'demo-cata',  now() - interval '1 day'),
  ('00000000-0000-4000-8000-000000000404', '00000000-0000-4000-8000-000000000001', 'destination', 'París',     '2027-07-12', '2027-07-15', NULL,       '00000000-0000-4000-8000-000000000104', NULL, 'demo-sofi',  now() - interval '1 day'),
  ('00000000-0000-4000-8000-000000000405', '00000000-0000-4000-8000-000000000001', 'activity',    'Torre de Belém',         '2027-07-02', '2027-07-02', '10:00', '00000000-0000-4000-8000-000000000201', 'Ir temprano', 'demo-tomi',  now() - interval '2 days'),
  ('00000000-0000-4000-8000-000000000406', '00000000-0000-4000-8000-000000000001', 'activity',    'Pastéis de Belém',       '2027-07-02', '2027-07-02', NULL,    '00000000-0000-4000-8000-000000000202', NULL, 'demo-benja', now() - interval '2 days'),
  ('00000000-0000-4000-8000-000000000407', '00000000-0000-4000-8000-000000000001', 'activity',    'Tren Lisboa → Madrid',   '2027-07-05', '2027-07-05', '08:15', NULL, 'Comprar pasajes con tiempo', 'demo-javi',  now() - interval '1 day'),
  ('00000000-0000-4000-8000-000000000408', '00000000-0000-4000-8000-000000000001', 'activity',    'Museo del Prado',        '2027-07-06', '2027-07-06', '18:00', '00000000-0000-4000-8000-000000000205', 'Gratis las últimas 2 horas', 'demo-javi',  now() - interval '1 day'),
  ('00000000-0000-4000-8000-000000000409', '00000000-0000-4000-8000-000000000001', 'activity',    'Sagrada Família',        '2027-07-09', '2027-07-09', '09:30', '00000000-0000-4000-8000-000000000207', NULL, 'demo-cata',  now() - interval '1 day'),
  ('00000000-0000-4000-8000-000000000410', '00000000-0000-4000-8000-000000000001', 'activity',    'Museo del Louvre',       '2027-07-13', '2027-07-13', NULL,    '00000000-0000-4000-8000-000000000209', NULL, 'demo-sofi',  now() - interval '1 day');

INSERT INTO activity_log (trip_id, actor_id, verb, entity_type, meta, created_at) VALUES
  ('00000000-0000-4000-8000-000000000001', 'demo-cata',  'trip.created',         'trip',  '{}', now() - interval '9 days'),
  ('00000000-0000-4000-8000-000000000001', 'demo-javi',  'member.joined',        'trip',  '{}', now() - interval '8 days'),
  ('00000000-0000-4000-8000-000000000001', 'demo-tomi',  'place.added',          'place', '{"title":"Torre de Belém","city":"Lisboa","kind":"place"}', now() - interval '7 days'),
  ('00000000-0000-4000-8000-000000000001', 'demo-cata',  'availability.done',    'trip',  '{}', now() - interval '6 days'),
  ('00000000-0000-4000-8000-000000000001', 'demo-sofi',  'member.joined',        'trip',  '{}', now() - interval '2 days'),
  ('00000000-0000-4000-8000-000000000001', 'demo-sofi',  'place.added',          'place', '{"title":"Coliseo","city":"Roma","kind":"place"}', now() - interval '2 days'),
  ('00000000-0000-4000-8000-000000000001', 'demo-sofi',  'wish.added',           'wish',  '{"title":"Ver un partido de fútbol"}', now() - interval '1 day'),
  ('00000000-0000-4000-8000-000000000001', 'demo-tomi',  'place.added',          'place', '{"title":"Trastevere de noche","city":"Roma","kind":"place"}', now() - interval '1 day');
