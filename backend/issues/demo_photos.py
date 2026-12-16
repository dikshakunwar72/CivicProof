"""Real, freely licensed photos from Wikimedia Commons, used for demo issues.

Each was checked by eye to match its issue type, and photos showing
identifiable faces up close or readable number plates were left out.
The licences (CC0 / CC BY / CC BY-SA) allow reuse with credit, so every
photo is stored with its photographer, licence and source page, and the
case page shows that credit. They are *illustrative*: they show the kind of
problem, not the exact place in the demo report.

URLs are exactly as returned by the Commons API (1920px versions where the
original is larger).
"""

_T = 'https://thumb.wikimedia.org/wikipedia/commons/thumb'
_U = 'https://upload.wikimedia.org/wikipedia/commons'
_PAGE = 'https://commons.wikimedia.org/wiki/File:'


def _photo(url, page_name, artist, licence):
    return {
        'url': url,
        'credit': f'Illustrative photo: {artist} / Wikimedia Commons, {licence}',
        'credit_url': _PAGE + page_name,
    }


PHOTOS = {
    # Roads
    'pothole_bike': _photo(f'{_T}/b/b1/Bache_ENP1.jpg/1920px-Bache_ENP1.jpg',
                           'Bache_ENP1.jpg', 'Anonymous', 'CC0'),
    'pothole_plastic': _photo(f'{_T}/e/ec/Bache_de_calle_de_Milpa_Alta.jpg/1920px-Bache_de_calle_de_Milpa_Alta.jpg',
                              'Bache_de_calle_de_Milpa_Alta.jpg', 'Aletsssss', 'CC BY 4.0'),
    'pothole_gravel': _photo(f'{_U}/7/7f/Aicp_-_1.jpg', 'Aicp_-_1.jpg', 'Flp cp', 'CC BY-SA 4.0'),
    'pothole_bus': _photo(f'{_U}/f/f5/BACHES_2.jpg', 'BACHES_2.jpg', 'Raammm10431', 'CC BY-SA 4.0'),
    # An "after repair" photo, kept for the completion-evidence step
    'pothole_patched': _photo(f'{_T}/6/60/Bache_tapado.jpg/1920px-Bache_tapado.jpg',
                              'Bache_tapado.jpg', 'Juulyyg', 'CC BY 4.0'),
    # Streetlights
    'dark_street': _photo(f'{_U}/d/db/Bache_en_pavimento1.jpg', 'Bache_en_pavimento1.jpg', 'Ximchsg', 'CC BY-SA 4.0'),
    'fallen_streetlight': _photo(f'{_T}/5/5f/A_fallen_street_light_pole.jpg/1920px-A_fallen_street_light_pole.jpg',
                                 'A_fallen_street_light_pole.jpg', 'Niera', 'CC BY-SA 4.0'),
    # Drainage
    'flood_biratnagar': _photo(f'{_T}/6/6f/Flood_in_Biratnagar_2019.jpg/1920px-Flood_in_Biratnagar_2019.jpg',
                               'Flood_in_Biratnagar_2019.jpg', 'Sandeep Raut', 'CC BY-SA 4.0'),
    'open_drain': _photo(f'{_T}/1/17/Open_Waste_Water.JPG/1920px-Open_Waste_Water.JPG',
                         'Open_Waste_Water.JPG', 'Rasumohan', 'CC BY-SA 4.0'),
    'open_sewer': _photo(f'{_T}/e/eb/Open_Sewer_%28244653631%29.jpeg/1920px-Open_Sewer_%28244653631%29.jpeg',
                         'Open_Sewer_(244653631).jpeg', 'Francisco Anzola', 'CC BY 3.0'),
    # Water
    'water_buckets': _photo(f'{_T}/4/4c/Buckets_on_queue.jpg/1920px-Buckets_on_queue.jpg',
                            'Buckets_on_queue.jpg', 'Starheroine', 'CC BY-SA 4.0'),
    # Waste (all photographed in Nepal)
    'garbage_wall': _photo(f'{_T}/9/9f/Garbage_1.jpg/1920px-Garbage_1.jpg',
                           'Garbage_1.jpg', 'Gaurav Dhwaj Khadka', 'CC BY-SA 4.0'),
    'garbage_kathmandu': _photo(f'{_T}/f/f5/Bikes_garbage.jpg/1920px-Bikes_garbage.jpg',
                                'Bikes_garbage.jpg', 'Holynow', 'CC BY-SA 3.0'),
    'riverbank_bagmati': _photo(f'{_T}/4/48/Bagmati-Wastage.jpg/1920px-Bagmati-Wastage.jpg',
                                'Bagmati-Wastage.jpg', 'Sabinanepal', 'CC BY-SA 4.0'),
    'riverbank_bishnumati': _photo(
        f'{_T}/b/b2/Kathmandu-Bishnumati-04-Bruecke-Muell-2013-gje.jpg/'
        '1920px-Kathmandu-Bishnumati-04-Bruecke-Muell-2013-gje.jpg',
        'Kathmandu-Bishnumati-04-Bruecke-Muell-2013-gje.jpg', 'Gerd Eichmann', 'CC BY-SA 4.0'),
    # Public facilities
    'mobile_toilet': _photo(
        f'{_T}/d/d9/Kathmandu_-_Rest_room_on_wheels_%289081646171%29.jpg/'
        '1920px-Kathmandu_-_Rest_room_on_wheels_%289081646171%29.jpg',
        'Kathmandu_-_Rest_room_on_wheels_(9081646171).jpg', 'Sharada Prasad CS', 'CC BY 2.0'),

    # --- "After" photos: authority completion evidence -------------------------
    'asphalt_repair': _photo(
        f'{_T}/d/d5/0118Hot-mix_asphalt_concrete_manual_pouring-paving_in_the_repair_and_maintenance_20.jpg/'
        '1920px-0118Hot-mix_asphalt_concrete_manual_pouring-paving_in_the_repair_and_maintenance_20.jpg',
        '0118Hot-mix_asphalt_concrete_manual_pouring-paving_in_the_repair_and_maintenance_20.jpg',
        'Judgefloro', 'CC0'),
    'drain_cleared': _photo(f'{_T}/b/b0/A_drainage.jpg/1920px-A_drainage.jpg',
                            'A_drainage.jpg', 'Taoheedah', 'CC BY-SA 4.0'),
    'riverbed_cleared': _photo(f'{_T}/f/f6/A_small_river.jpg/1920px-A_small_river.jpg',
                               'A_small_river.jpg', 'Iceshra', 'CC BY-SA 4.0'),

    # --- Citizen photo for a dispute: the hole is still there -------------------
    'pothole_still_open': _photo(
        f'{_T}/c/c9/169th_St_81st_Av_td_%282019-07-11%29_05.jpg/1920px-169th_St_81st_Av_td_%282019-07-11%29_05.jpg',
        '169th_St_81st_Av_td_(2019-07-11)_05.jpg', 'Tdorante10', 'CC BY-SA 4.0'),
}
