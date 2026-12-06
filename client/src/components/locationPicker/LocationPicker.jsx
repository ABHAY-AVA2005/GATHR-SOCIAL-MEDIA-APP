// Provides manual location input, browser Geolocation reverse-geocoding, place search, and map preview.
// Uses Google Maps JS API when NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is set, falling back to Nominatim and Embed.
// Integrates Google Maps JS API when NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is set, falling back to Nominatim.
import React, { useEffect, useRef, useState } from "react";

const GOOGLE_MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";

let googleMapsPromise = null;
const loadGoogleMaps = () => {
  if (typeof window === "undefined" || !GOOGLE_MAPS_KEY) return Promise.resolve(null);
  if (window.google?.maps) return Promise.resolve(window.google.maps);
  if (!googleMapsPromise) {
    googleMapsPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_MAPS_KEY)}&libraries=places`;
      script.async = true;
      script.defer = true;
      script.onload = () => resolve(window.google?.maps || null);
      script.onerror = () => reject(new Error("Unable to load Google Maps."));
      document.head.appendChild(script);
    });
  }
  return googleMapsPromise;
};

const formatShortPlace = (addressObj, fallback) => {
  if (!addressObj) return (fallback || "").slice(0, 100);
  const parts = [
    addressObj.tourism || addressObj.amenity || addressObj.road || addressObj.neighbourhood || addressObj.suburb,
    addressObj.city || addressObj.town || addressObj.village || addressObj.state_district,
    addressObj.country,
  ].filter(Boolean);
  return (parts.join(", ") || fallback || "").slice(0, 100);
};

export default function LocationPicker({ value, onChange }) {
  const [coords, setCoords] = useState(null);
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [statusError, setStatusError] = useState("");
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);

  const reverseGeocode = async (lat, lng) => {
    if (GOOGLE_MAPS_KEY && window.google?.maps) {
      const geocoder = new window.google.maps.Geocoder();
      const response = await geocoder.geocode({ location: { lat, lng } });
      const label = response.results?.[0]?.formatted_address;
      if (label) return label.slice(0, 100);
    }
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`
    );
    if (!res.ok) return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    const data = await res.json();
    return formatShortPlace(data.address, data.display_name);
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setStatusError("Geolocation is not supported by your browser.");
      return;
    }
    setLocating(true);
    setStatusError("");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setCoords({ lat, lng });
        setShowMap(true);
        try {
          const label = await reverseGeocode(lat, lng);
          onChange(label);
          setResults([]);
        } catch {
          onChange(`${lat.toFixed(4)}, ${lng.toFixed(4)}`);
        } finally {
          setLocating(false);
        }
      },
      (err) => {
        setStatusError(err.message || "Unable to get current location.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSearch = async () => {
    const query = (value || "").trim();
    if (!query) {
      setStatusError("Type a place name to search.");
      return;
    }
    setSearching(true);
    setStatusError("");
    try {
      if (GOOGLE_MAPS_KEY) {
        const maps = await loadGoogleMaps();
        if (maps) {
          const geocoder = new maps.Geocoder();
          const response = await geocoder.geocode({ address: query });
          const mapped = (response.results || []).slice(0, 5).map((item) => ({
            label: item.formatted_address.slice(0, 100),
            lat: item.geometry.location.lat(),
            lng: item.geometry.location.lng(),
          }));
          setResults(mapped);
          if (mapped.length === 0) setStatusError("No matching places found.");
          return;
        }
      }
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q=${encodeURIComponent(query)}`
      );
      const data = await res.json();
      const mapped = (Array.isArray(data) ? data : []).map((item) => ({
        label: String(item.display_name || "").slice(0, 100),
        lat: Number(item.lat),
        lng: Number(item.lon),
      }));
      setResults(mapped);
      if (mapped.length === 0) setStatusError("No matching places found.");
    } catch {
      setStatusError("Unable to search locations right now.");
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    if (!showMap || !GOOGLE_MAPS_KEY || !mapContainerRef.current) return undefined;
    let active = true;
    const center = coords || { lat: 17.3616, lng: 78.4747 };

    loadGoogleMaps()
      .then((maps) => {
        if (!active || !maps || !mapContainerRef.current) return;
        const map = new maps.Map(mapContainerRef.current, {
          center,
          zoom: 14,
          mapTypeControl: false,
          streetViewControl: false,
        });
        const marker = new maps.Marker({
          position: center,
          map,
          draggable: true,
        });
        mapInstanceRef.current = map;
        markerRef.current = marker;

        const updateFromLatLng = async (latLng) => {
          const lat = latLng.lat();
          const lng = latLng.lng();
          setCoords({ lat, lng });
          try {
            const label = await reverseGeocode(lat, lng);
            if (active) onChange(label);
          } catch {
            if (active) onChange(`${lat.toFixed(4)}, ${lng.toFixed(4)}`);
          }
        };

        map.addListener("click", (e) => {
          if (!e.latLng) return;
          marker.setPosition(e.latLng);
          updateFromLatLng(e.latLng);
        });
        marker.addListener("dragend", (e) => {
          if (e.latLng) updateFromLatLng(e.latLng);
        });
      })
      .catch(() => {
        if (active) setStatusError("Unable to load interactive Google Map.");
      });

    return () => {
      active = false;
    };
  }, [showMap, coords?.lat, coords?.lng]);

  return (
    <div className="locationPicker">
      <div className="locationInputRow">
        <input
          type="text"
          placeholder="Add or search location"
          className="location"
          maxLength={100}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleSearch();
            }
          }}
        />
        <button type="button" onClick={handleSearch} disabled={searching} title="Search location">
          {searching ? "..." : "Search"}
        </button>
      </div>

      <div className="locationActions">
        <button type="button" onClick={handleUseCurrentLocation} disabled={locating}>
          {locating ? "Locating..." : "Use current location"}
        </button>
        <button type="button" onClick={() => setShowMap((prev) => !prev)}>
          {showMap ? "Hide map" : "Map"}
        </button>
      </div>

      {statusError && <small className="locationError">{statusError}</small>}

      {results.length > 0 && (
        <div className="locationResults">
          {results.map((item, idx) => (
            <button
              type="button"
              key={`${idx}-${item.lat}-${item.lng}`}
              onClick={() => {
                onChange(item.label);
                setCoords({ lat: item.lat, lng: item.lng });
                setResults([]);
                setShowMap(true);
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {showMap && (
        <div className="locationMapWrap">
          {GOOGLE_MAPS_KEY ? (
            <div ref={mapContainerRef} className="locationGoogleMap" />
          ) : coords ? (
            <iframe
              title="Selected location on Google Maps"
              className="locationGoogleMap"
              loading="lazy"
              src={`https://maps.google.com/maps?q=${coords.lat},${coords.lng}&z=15&output=embed`}
            />
          ) : (
            <small className="locationHint">
              Click &quot;Use current location&quot; or search a place to preview it on Google Maps.
            </small>
          )}
        </div>
      )}
    </div>
  );
}
